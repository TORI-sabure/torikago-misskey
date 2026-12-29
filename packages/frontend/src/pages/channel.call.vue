<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.root">
	<div :class="$style.status">
		<i class="ti ti-phone-call ti-fw"></i>
		<span :class="$style.title">{{ i18n.ts.channelCall }}</span>
		<span v-if="participantCount > 0" :class="$style.count">{{ i18n.tsx.channelCallInProgress({ count: participantCount }) }}</span>
		<span v-else :class="$style.count">{{ i18n.ts.channelCallNobody }}</span>
	</div>

	<div :class="$style.actions">
		<MkButton v-if="!isActive" primary rounded :disabled="callSession.busy" @click="joinCall(channel)"><i class="ti ti-phone"></i> {{ i18n.ts.channelCallJoin }}</MkButton>
		<template v-else>
			<MkButton rounded :disabled="callSession.busy" @click="toggleMute()"><i :class="callSession.muted ? 'ti ti-microphone-off' : 'ti ti-microphone'"></i> {{ callSession.muted ? i18n.ts.channelCallUnmute : i18n.ts.channelCallMute }}</MkButton>
			<MkButton rounded danger :disabled="callSession.busy" @click="leaveCall()"><i class="ti ti-phone-off"></i> {{ i18n.ts.channelCallLeave }}</MkButton>
		</template>
	</div>
</div>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import * as Misskey from 'misskey-js';
import MkButton from '@/components/MkButton.vue';
import { i18n } from '@/i18n.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { callSession, joinCall, leaveCall, toggleMute, restoreIfJoined } from '@/utility/channel-call-session.js';

const props = defineProps<{
	channel: Misskey.entities.Channel;
}>();

const POLL_INTERVAL_MS = 5 * 1000;

// この画面のチャンネルの参加者 (参加中のチャンネルなら、セッションの参加者を使う)
const ownParticipants = ref<string[]>([]);
const isActive = computed(() => callSession.joined && callSession.channelId === props.channel.id);
const participantCount = computed(() => (isActive.value ? callSession.participants : ownParticipants.value).length);

let pollTimer: number | null = null;
let unmounted = false;

async function refreshOwnParticipants(): Promise<void> {
	const { userIds } = await misskeyApi('channels/call/state', { channelId: props.channel.id });
	if (unmounted) return;
	ownParticipants.value = userIds;
}

onMounted(() => {
	// リロードなどで参加中に戻った場合は、参加ボタンを出さずに通話へ戻る
	restoreIfJoined({ id: props.channel.id, name: props.channel.name }).catch(() => {});
	refreshOwnParticipants().catch(() => {});
	pollTimer = window.setInterval(() => {
		refreshOwnParticipants().catch(() => {});
	}, POLL_INTERVAL_MS);
});

// 画面を離れても通話は続く (退出は通話バーから行う)
onUnmounted(() => {
	unmounted = true;
	if (pollTimer != null) window.clearInterval(pollTimer);
	pollTimer = null;
});
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: var(--MI-marginHalf);
	padding: var(--MI-margin);
}

.status {
	display: flex;
	align-items: center;
	gap: var(--MI-marginHalf);
}

.title {
	font-weight: bold;
}

.count {
	color: var(--MI_THEME-fgTransparentWeak);
}

.actions {
	display: flex;
	gap: var(--MI-marginHalf);
}
</style>
