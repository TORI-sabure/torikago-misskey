<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- 設定 → 環境設定 → ナビゲーションバー (pages/settings/navbar.vue) と同じUIで、タイムラインバーを編集するダイアログ -->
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
				<MkDraggable
					v-model="items"
					direction="vertical"
					manualDragStart
				>
					<template #default="{ item, dragStart }">
						<div :class="$style.item">
							<button class="_button" :class="$style.itemHandle" tabindex="-1" :draggable="true" @dragstart.stop="dragStart"><i class="ti ti-menu"></i></button>
							<button v-if="isTimelineBarTargetType(item.type)" class="_button" :class="$style.itemIconButton" :title="i18n.ts.icon" @click="editIcon(item.id)">
								<i class="ti-fw" :class="[$style.itemIcon, iconOf(item)]"></i>
							</button>
							<i v-else class="ti-fw" :class="[$style.itemIcon, iconOf(item)]"></i>
							<span :class="$style.itemText">{{ titleOf(item) }}</span>
							<button class="_button" :class="$style.itemRemove" @click="removeItem(item.id)"><i class="ti ti-x"></i></button>
						</div>
					</template>
				</MkDraggable>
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
import MkDraggable from '@/components/MkDraggable.vue';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { genId } from '@/utility/id.js';
import { availableBasicTimelines, basicTimelineLabel } from '@/timelines.js';
import {
	fetchTimelineBarTargetCandidates,
	fetchTimelineBarTargetNames,
	getDefaultTimelineBarItems,
	getTimelineBarItems,
	isTimelineBarTargetType,
	normalizeTablerIcon,
	timelineBarDefaultIcon,
	timelineBarMenuTitle,
	timelineBarMenuTypes,
	timelineBarTypeTitle,
} from '@/utility/timeline-bar.js';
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

async function addTarget(type: TimelineBarTargetType) {
	const added = new Set(items.value.filter(i => i.type === type).map(i => i.targetId));
	const candidates = (await fetchTimelineBarTargetCandidates(type)).filter(c => !added.has(c.id));
	if (candidates.length === 0) {
		os.alert({ type: 'info', text: i18n.ts.nothing });
		return;
	}

	const { canceled, result: targetId } = await os.select({
		title: type === 'list' ? i18n.ts.selectList : type === 'antenna' ? i18n.ts.selectAntenna : i18n.ts.selectChannel,
		items: candidates.map(c => ({ value: c.id, label: c.name })),
	});
	if (canceled || targetId == null) return;

	names.value[type][targetId] = candidates.find(c => c.id === targetId)?.name ?? '';
	items.value = [...items.value, { id: genId(), type, targetId }];
}

async function editIcon(itemId: string) {
	const item = items.value.find(i => i.id === itemId);
	if (item == null) return;

	const { canceled, result } = await os.inputText({
		title: i18n.ts.icon,
		text: i18n.ts.timelineBarIconDescription,
		default: iconOf(item).replace(/^ti ti-/, ''),
		placeholder: 'star',
	});
	if (canceled || result == null) return;

	// 空にしたときはデフォルトのアイコンに戻す
	if (result.trim() === '') {
		item.icon = undefined;
		return;
	}

	const icon = normalizeTablerIcon(result);
	if (icon == null) {
		os.alert({ type: 'error', text: i18n.ts.invalidValue });
		return;
	}
	item.icon = icon;
}

function removeItem(itemId: string) {
	items.value = items.value.filter(i => i.id !== itemId);
}

function save() {
	prefer.commit('timelineBar', items.value.map(({ type, targetId, icon }) => {
		const out: TimelineBarItem = { type };
		if (targetId != null) out.targetId = targetId;
		if (icon != null) out.icon = icon;
		return out;
	}));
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
	position: relative;
	display: block;
	line-height: 2.85rem;
	text-overflow: ellipsis;
	overflow: hidden;
	white-space: nowrap;
	color: var(--MI_THEME-navFg);
}

.itemIcon {
	position: relative;
	width: 32px;
	margin-right: 8px;
}

.itemIconButton {
	color: inherit;
}

.itemText {
	position: relative;
	font-size: 0.9em;
}

.itemRemove {
	position: absolute;
	z-index: 10000;
	width: 32px;
	height: 32px;
	color: #ff2a2a;
	right: 8px;
	opacity: 0.8;
}

.itemHandle {
	cursor: move;
	width: 32px;
	height: 32px;
	margin: 0 8px;
	opacity: 0.5;
}
</style>
