<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- タイムラインバーに置くリスト・アンテナ・チャンネルと、そのアイコンを選ぶダイアログ -->
<template>
<MkModalWindow
	ref="windowEl"
	:withOkButton="true"
	:okButtonDisabled="targetId == null"
	:width="400"
	:height="360"
	@ok="ok"
	@close="cancel"
	@closed="emit('closed')"
>
	<template #header>{{ title }}</template>
	<div class="_spacer" style="--MI_SPACER-min: 20px; --MI_SPACER-max: 28px;">
		<MkLoading v-if="fetching"/>
		<div v-else class="_gaps_m">
			<MkSelect v-model="targetId" :items="selectItems">
				<template #label>{{ title }}</template>
			</MkSelect>
			<div :class="$style.iconRow">
				<i class="ti-fw" :class="[$style.icon, icon]"></i>
				<MkButton @click="editIcon"><i class="ti ti-pencil"></i> {{ i18n.ts.editIcon }}</MkButton>
			</div>
		</div>
	</div>
</MkModalWindow>
</template>

<script lang="ts" setup>
import { computed, ref, useTemplateRef } from 'vue';
import MkModalWindow from '@/components/MkModalWindow.vue';
import MkLoading from '@/components/global/MkLoading.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkButton from '@/components/MkButton.vue';
import { i18n } from '@/i18n.js';
import { fetchTimelineBarTargetCandidates, timelineBarDefaultIcon } from '@/utility/timeline-bar.js';
import { pickTimelineBarIcon } from '@/utility/timeline-bar-dialogs.js';
import type { TimelineBarTargetCandidate, TimelineBarTargetType } from '@/utility/timeline-bar.js';

const props = defineProps<{
	type: TimelineBarTargetType;
	/** すでにバーにあるもの (候補から除く) */
	excludeIds?: string[];
	/** 編集のときの、現在の対象・名前・アイコン */
	initialTargetId?: string;
	initialTargetName?: string;
	initialIcon?: string;
	/** チャンネルの候補に、注目のチャンネルも含める (管理画面用) */
	includeFeatured?: boolean;
}>();

const emit = defineEmits<{
	(ev: 'done', value: { targetId: string; name: string; icon: string }): void;
	(ev: 'close'): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const fetching = ref(true);
const candidates = ref<TimelineBarTargetCandidate[]>([]);
const targetId = ref<string | null>(props.initialTargetId ?? null);
const icon = ref<string>(props.initialIcon ?? timelineBarDefaultIcon(props.type));

const title = computed(() => props.type === 'list' ? i18n.ts.selectList : props.type === 'antenna' ? i18n.ts.selectAntenna : i18n.ts.selectChannel);

const selectItems = computed(() => candidates.value.map(c => ({ value: c.id, label: c.name })));

fetchTimelineBarTargetCandidates(props.type, { includeFeatured: props.includeFeatured }).then(result => {
	const exclude = new Set(props.excludeIds ?? []);
	const list = result.filter(c => !exclude.has(c.id));
	// 編集中の対象が候補にない場合(お気に入りでないデフォルトチャンネルなど)も選べるようにする
	if (props.initialTargetId != null && !list.some(c => c.id === props.initialTargetId)) {
		list.unshift({ id: props.initialTargetId, name: props.initialTargetName ?? props.initialTargetId });
	}
	candidates.value = list;
	if (targetId.value == null && list.length > 0) targetId.value = list[0].id;
}).finally(() => {
	fetching.value = false;
});

async function editIcon() {
	const picked = await pickTimelineBarIcon(icon.value);
	if (picked != null) icon.value = picked;
}

function ok() {
	const target = candidates.value.find(c => c.id === targetId.value);
	if (target == null) return;
	emit('done', { targetId: target.id, name: target.name, icon: icon.value });
	windowEl.value?.close();
}

function cancel() {
	emit('close');
	windowEl.value?.close();
}
</script>

<style lang="scss" module>
.iconRow {
	display: flex;
	align-items: center;
	gap: 12px;
}

.icon {
	font-size: 24px;
}
</style>
