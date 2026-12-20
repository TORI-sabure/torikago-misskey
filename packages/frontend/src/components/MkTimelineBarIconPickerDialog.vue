<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!-- タイムラインバーのアイコンを一覧から選ぶダイアログ -->
<template>
<MkModalWindow
	ref="windowEl"
	:withOkButton="false"
	:width="420"
	:height="560"
	@close="cancel"
	@closed="emit('closed')"
>
	<template #header>{{ i18n.ts.selectIcon }}</template>
	<div class="_spacer" style="--MI_SPACER-min: 20px; --MI_SPACER-max: 28px;">
		<div class="_gaps_m">
			<MkInput v-model="query" type="search">
				<template #prefix><i class="ti ti-search"></i></template>
				<template #label>{{ i18n.ts.search }}</template>
			</MkInput>
			<div v-if="filtered.length > 0" :class="$style.grid">
				<button
					v-for="icon in filtered"
					:key="icon"
					class="_button"
					:class="[$style.item, { [$style.selected]: icon === current }]"
					:title="icon.replace('ti ti-', '')"
					@click="select(icon)"
				>
					<i class="ti-fw" :class="icon"></i>
				</button>
			</div>
			<div v-else :class="$style.empty">{{ i18n.ts.notFound }}</div>
		</div>
	</div>
</MkModalWindow>
</template>

<script lang="ts" setup>
import { computed, ref, useTemplateRef } from 'vue';
import MkModalWindow from '@/components/MkModalWindow.vue';
import MkInput from '@/components/MkInput.vue';
import { i18n } from '@/i18n.js';
import { timelineBarIconClasses } from '@/utility/timeline-bar-icons.js';

defineProps<{
	/** 現在選択されているアイコン (Tabler Icons のクラス名) */
	current?: string;
}>();

const emit = defineEmits<{
	(ev: 'done', icon: string): void;
	(ev: 'close'): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const query = ref('');

const filtered = computed(() => {
	const q = query.value.trim().toLowerCase();
	return q === '' ? timelineBarIconClasses : timelineBarIconClasses.filter(icon => icon.includes(q));
});

function select(icon: string) {
	emit('done', icon);
	windowEl.value?.close();
}

function cancel() {
	emit('close');
	windowEl.value?.close();
}
</script>

<style lang="scss" module>
.grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
	gap: 8px;
}

.item {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 48px;
	font-size: 20px;
	border-radius: 8px;
	background: var(--MI_THEME-panel);
	border: solid 1px var(--MI_THEME-divider);

	&:hover {
		border-color: var(--MI_THEME-accent);
	}

	&.selected {
		color: var(--MI_THEME-fgOnAccent);
		background: var(--MI_THEME-accent);
		border-color: var(--MI_THEME-accent);
	}
}

.empty {
	text-align: center;
	opacity: 0.7;
}
</style>
