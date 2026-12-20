<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- 設定 → 環境設定 → ナビゲーションバー (pages/settings/navbar.vue) を元にした、タイムラインバーを編集するダイアログ -->
<template>
<MkModalWindow
	ref="windowEl"
	:withOkButton="false"
	:width="450"
	:height="600"
	@close="onClose"
	@closed="emit('closed')"
>
	<template #header>{{ i18n.ts.editTimelineBar }}</template>
	<div class="_spacer" style="--MI_SPACER-min: 20px; --MI_SPACER-max: 28px;">
		<MkLoading v-if="fetching"/>
		<div v-else class="_gaps_m">
			<MkContainer :showHeader="false">
				<div v-for="(item, index) in items" :key="item.id" :class="$style.item">
					<div :class="$style.itemMove">
						<button class="_button" :class="$style.itemMoveButton" :disabled="index === 0" :title="i18n.ts.moveUp" @click="moveItem(index, -1)"><i class="ti ti-chevron-up"></i></button>
						<button class="_button" :class="$style.itemMoveButton" :disabled="index === items.length - 1" :title="i18n.ts.moveDown" @click="moveItem(index, 1)"><i class="ti ti-chevron-down"></i></button>
					</div>
					<i class="ti-fw" :class="[$style.itemIcon, iconOf(item)]"></i>
					<span :class="$style.itemText">{{ titleOf(item) }}</span>
					<button v-if="isTimelineBarTargetType(item.type)" class="_button" :class="$style.itemButton" :title="i18n.ts.edit" @click="editTarget(item.id)"><i class="ti ti-pencil"></i></button>
					<button class="_button" :class="[$style.itemButton, $style.itemRemove]" :title="i18n.ts.remove" @click="removeItem(item.id)"><i class="ti ti-x"></i></button>
				</div>
			</MkContainer>
			<div class="_buttons">
				<MkButton @click="addItem"><i class="ti ti-plus"></i> {{ i18n.ts.addItem }}</MkButton>
				<MkButton danger @click="reset"><i class="ti ti-reload"></i> {{ i18n.ts.default }}</MkButton>
				<MkButton primary class="save" @click="save"><i class="ti ti-device-floppy"></i> {{ i18n.ts.save }}</MkButton>
			</div>
		</div>
	</div>
</MkModalWindow>
</template>

<script lang="ts" setup>
import { ref, useTemplateRef } from 'vue';
import MkModalWindow from '@/components/MkModalWindow.vue';
import MkLoading from '@/components/global/MkLoading.vue';
import MkButton from '@/components/MkButton.vue';
import MkContainer from '@/components/MkContainer.vue';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { genId } from '@/utility/id.js';
import { availableBasicTimelines, basicTimelineLabel } from '@/timelines.js';
import {
	fetchTimelineBarTargetNames,
	getDefaultTimelineBarItems,
	getTimelineBarItems,
	isTimelineBarTargetType,
	timelineBarDefaultIcon,
	timelineBarMenuTitle,
	timelineBarMenuTypes,
	timelineBarTypeTitle,
	computeDismissedDefaultChannels,
} from '@/utility/timeline-bar.js';
import { selectTimelineBarTarget } from '@/utility/timeline-bar-dialogs.js';
import type { TimelineBarItem, TimelineBarItemType, TimelineBarTargetNames, TimelineBarTargetType } from '@/utility/timeline-bar.js';

const emit = defineEmits<{
	(ev: 'closed'): void;
}>();

type EditingItem = TimelineBarItem & { id: string };

const windowEl = useTemplateRef('windowEl');
const fetching = ref(true);
const names = ref<TimelineBarTargetNames>({ list: {}, antenna: {}, channel: {} });

function toEditingItems(source: TimelineBarItem[]): EditingItem[] {
	return source.map(x => ({ ...x, id: genId() }));
}

const items = ref<EditingItem[]>(toEditingItems(getTimelineBarItems()));

fetchTimelineBarTargetNames(items.value).then(result => {
	names.value = result;
}).finally(() => {
	fetching.value = false;
});

function iconOf(item: TimelineBarItem): string {
	return item.icon ?? timelineBarDefaultIcon(item.type);
}

function titleOf(item: TimelineBarItem): string {
	if (isTimelineBarTargetType(item.type) && item.targetId != null) {
		return names.value[item.type][item.targetId] ?? timelineBarTypeTitle(item.type);
	}
	return timelineBarTypeTitle(item.type);
}

function moveItem(index: number, delta: -1 | 1) {
	const to = index + delta;
	if (to < 0 || to >= items.value.length) return;
	const next = [...items.value];
	[next[index], next[to]] = [next[to], next[index]];
	items.value = next;
}

async function addItem() {
	const has = (type: TimelineBarItemType) => items.value.some(i => i.type === type);

	const { canceled, result: type } = await os.select({
		title: i18n.ts.addItem,
		items: [
			...availableBasicTimelines().filter(tl => !has(tl)).map(tl => ({ value: tl, label: basicTimelineLabel(tl) })),
			...timelineBarMenuTypes.filter(t => !has(t)).map(t => ({ value: t, label: timelineBarMenuTitle(t) })),
			{ value: 'list', label: i18n.ts.selectList },
			{ value: 'antenna', label: i18n.ts.selectAntenna },
			{ value: 'channel', label: i18n.ts.selectChannel },
		],
	});
	if (canceled || type == null) return;

	if (isTimelineBarTargetType(type)) {
		await addTarget(type);
	} else {
		items.value = [...items.value, { id: genId(), type: type as TimelineBarItemType }];
	}
}

function targetIdsOf(type: TimelineBarTargetType, exceptItemId?: string): string[] {
	return items.value
		.filter(i => i.type === type && i.id !== exceptItemId && i.targetId != null)
		.map(i => i.targetId as string);
}

async function addTarget(type: TimelineBarTargetType) {
	const result = await selectTimelineBarTarget({ type, excludeIds: targetIdsOf(type) });
	if (result == null) return;

	names.value[type][result.targetId] = result.name;
	items.value = [...items.value, { id: genId(), type, targetId: result.targetId, icon: result.icon }];
}

// 「○○を選択」の画面を開き直して、対象とアイコンを変更する
async function editTarget(itemId: string) {
	const item = items.value.find(i => i.id === itemId);
	if (item == null || !isTimelineBarTargetType(item.type)) return;

	const type = item.type;
	const result = await selectTimelineBarTarget({
		type,
		excludeIds: targetIdsOf(type, itemId),
		initialTargetId: item.targetId,
		initialTargetName: item.targetId != null ? names.value[type][item.targetId] : undefined,
		initialIcon: iconOf(item),
	});
	if (result == null) return;

	names.value[type][result.targetId] = result.name;
	item.targetId = result.targetId;
	item.icon = result.icon;
}

function removeItem(itemId: string) {
	items.value = items.value.filter(i => i.id !== itemId);
}

function save() {
	const saved = items.value.map(({ type, targetId, icon }) => {
		const out: TimelineBarItem = { type };
		if (targetId != null) out.targetId = targetId;
		if (icon != null) out.icon = icon;
		return out;
	});
	prefer.commit('timelineBar', saved);
	prefer.commit('timelineBarDismissedChannels', computeDismissedDefaultChannels(saved));
	os.success();
	windowEl.value?.close();
}

async function reset() {
	items.value = toEditingItems(getDefaultTimelineBarItems());
	names.value = await fetchTimelineBarTargetNames(items.value);
}

function onClose() {
	windowEl.value?.close();
}
</script>

<style lang="scss" module>
.item {
	display: flex;
	align-items: center;
	min-height: 2.85rem;
	padding: 2px 0;
	color: var(--MI_THEME-navFg);
}

.itemMove {
	display: flex;
	flex-direction: column;
	margin: 0 4px 0 8px;
}

.itemMoveButton {
	width: 28px;
	height: 18px;
	opacity: 0.6;

	&:disabled {
		opacity: 0.2;
		cursor: default;
	}
}

.itemIcon {
	flex-shrink: 0;
	width: 32px;
	margin-right: 8px;
}

.itemText {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 0.9em;
}

.itemButton {
	flex-shrink: 0;
	width: 32px;
	height: 32px;
	opacity: 0.8;
}

.itemRemove {
	margin-right: 8px;
	color: #ff2a2a;
}
</style>
