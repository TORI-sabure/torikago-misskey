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
				<div ref="listEl" :class="$style.list">
					<div
						v-for="(item, index) in items"
						:key="item.id"
						data-drag-row
						:class="[$style.item, { [$style.dragging]: dragIndex === index }]"
					>
						<button
							class="_button"
							:class="$style.itemHandle"
							tabindex="-1"
							draggable="false"
							@pointerdown="onHandlePointerDown($event, index)"
							@pointermove="onHandlePointerMove($event)"
							@pointerup="endDrag($event, true)"
							@pointercancel="endDrag($event, false)"
						><i class="ti ti-menu"></i></button>
						<i class="ti-fw" :class="[$style.itemIcon, iconOf(item)]"></i>
						<span :class="$style.itemText">{{ titleOf(item) }}</span>
						<button v-if="isTimelineBarTargetType(item.type)" class="_button" :class="$style.itemButton" :title="i18n.ts.edit" @click="editTarget(item.id)"><i class="ti ti-pencil"></i></button>
						<button class="_button" :class="[$style.itemButton, $style.itemRemove]" :title="i18n.ts.remove" @click="removeItem(item.id)"><i class="ti ti-x"></i></button>
					</div>
					<div v-if="dropLineVisible" :class="$style.dropLine" :style="{ top: dropLineY + 'px' }"></div>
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
import { computed, ref, useTemplateRef, watch } from 'vue';
import MkModalWindow from '@/components/MkModalWindow.vue';
import MkLoading from '@/components/global/MkLoading.vue';
import MkButton from '@/components/MkButton.vue';
import MkContainer from '@/components/MkContainer.vue';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { prefer } from '@/preferences.js';
import { genId } from '@/utility/id.js';
import { availableBasicTimelines, basicTimelineLabel, isAvailableBasicTimeline, isBasicTimeline, recommendedTimelineAccessChecked } from '@/timelines.js';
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
	filterAvailableTimelineBarItems,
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

const items = ref<EditingItem[]>([]);

function initItems() {
	items.value = toEditingItems(getTimelineBarItems());
	fetchTimelineBarTargetNames(items.value).then(result => {
		names.value = result;
	}).finally(() => {
		fetching.value = false;
	});
}

// おすすめTLの閲覧可否は非同期で確認されるため、確認が終わってから一覧を作る
if (recommendedTimelineAccessChecked.value) {
	initItems();
} else {
	const stop = watch(recommendedTimelineAccessChecked, (checked) => {
		if (!checked) return;
		stop();
		initItems();
	});
}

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

// タイムラインバーの並べ替え。
// ブラウザ標準のドラッグはスマホで長押しが必要なため、ハンドルのポインター操作で行う(ハンドルを押して動かせばすぐ始まる)。
const listEl = useTemplateRef('listEl');
const dragIndex = ref<number | null>(null);
const dropGap = ref<number | null>(null);
const dropLineY = ref(0);
let dragPointerId: number | null = null;

// 挿入線を出すのは、並び順が実際に変わる位置のときだけ
const dropLineVisible = computed(() => {
	const from = dragIndex.value;
	const gap = dropGap.value;
	if (from == null || gap == null) return false;
	return gap !== from && gap !== from + 1;
});

function rowElements(): HTMLElement[] {
	return listEl.value ? [...listEl.value.querySelectorAll<HTMLElement>('[data-drag-row]')] : [];
}

function updateDropGap(clientY: number) {
	const container = listEl.value;
	const rows = rowElements();
	if (container == null || rows.length === 0) return;

	let gap = rows.length;
	for (let i = 0; i < rows.length; i++) {
		const r = rows[i].getBoundingClientRect();
		if (clientY < r.top + r.height / 2) {
			gap = i;
			break;
		}
	}
	const lineAt = gap < rows.length
		? rows[gap].getBoundingClientRect().top
		: rows[rows.length - 1].getBoundingClientRect().bottom;
	dropLineY.value = lineAt - container.getBoundingClientRect().top;
	dropGap.value = gap;
}

function onHandlePointerDown(ev: PointerEvent, index: number) {
	if (ev.pointerType === 'mouse' && ev.button !== 0) return;
	ev.preventDefault();
	(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
	dragPointerId = ev.pointerId;
	dragIndex.value = index;
	updateDropGap(ev.clientY);
}

function onHandlePointerMove(ev: PointerEvent) {
	if (dragIndex.value == null || ev.pointerId !== dragPointerId) return;
	updateDropGap(ev.clientY);
}

function endDrag(ev: PointerEvent, commit: boolean) {
	if (ev.pointerId !== dragPointerId) return;
	const from = dragIndex.value;
	const gap = dropGap.value;
	(ev.currentTarget as HTMLElement).releasePointerCapture?.(ev.pointerId);
	dragPointerId = null;
	dragIndex.value = null;
	dropGap.value = null;

	if (!commit || from == null || gap == null) return;
	if (gap === from || gap === from + 1) return;

	const next = [...items.value];
	const [moved] = next.splice(from, 1);
	next.splice(gap > from ? gap - 1 : gap, 0, moved);
	items.value = next;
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
	// 今は閲覧できず編集画面に出ていない基本のタイムライン(おすすめTLなど)は、そのまま残す
	const hidden = (prefer.r.timelineBar.value ?? []).filter(i => isBasicTimeline(i.type) && !isAvailableBasicTimeline(i.type));
	prefer.commit('timelineBar', [...saved, ...hidden]);
	prefer.commit('timelineBarDismissedChannels', computeDismissedDefaultChannels(saved));
	os.success();
	windowEl.value?.close();
}

async function reset() {
	items.value = toEditingItems(filterAvailableTimelineBarItems(getDefaultTimelineBarItems()));
	names.value = await fetchTimelineBarTargetNames(items.value);
}

function onClose() {
	windowEl.value?.close();
}
</script>

<style lang="scss" module>
.list {
	position: relative;
}

.item {
	display: flex;
	align-items: center;
	position: relative;
	min-height: 2.85rem;
	color: var(--MI_THEME-navFg);
}

.dragging {
	opacity: 0.4;
}

.itemHandle {
	cursor: grab;
	width: 32px;
	height: 32px;
	margin: 0 8px;
	opacity: 0.5;
	flex-shrink: 0;
	/* 指で触ったときに、ページのスクロールではなくこのハンドルの並べ替えとして扱う */
	touch-action: none;
	user-select: none;
}

.dropLine {
	position: absolute;
	left: 0;
	right: 0;
	height: 2px;
	margin-top: -1px;
	background: var(--MI_THEME-accent);
	border-radius: 2px;
	pointer-events: none;
	z-index: 1;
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
