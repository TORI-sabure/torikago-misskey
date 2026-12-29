<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.root">
	<div :class="$style.header">
		<div :class="$style.status">
			<i class="ti ti-phone-call ti-fw"></i>
			<span :class="$style.title">{{ i18n.ts.channelCall }}</span>
			<span :class="$style.count">{{ participantCount > 0 ? i18n.tsx.channelCallInProgress({ count: participantCount }) : i18n.ts.channelCallNobody }}</span>
		</div>

		<div :class="$style.actions">
			<MkButton v-if="!isActive" primary rounded :disabled="callSession.busy" @click="joinCall(channel)"><i class="ti ti-phone"></i> {{ i18n.ts.channelCallJoin }}</MkButton>
			<template v-else>
				<MkButton rounded :disabled="callSession.busy || callSession.adminMuted" @click="toggleMute()"><i :class="callSession.muted ? 'ti ti-microphone-off' : 'ti ti-microphone'"></i> {{ callSession.muted ? i18n.ts.channelCallUnmute : i18n.ts.channelCallMute }}</MkButton>
				<MkButton rounded danger :disabled="callSession.busy" @click="leaveCall()"><i class="ti ti-phone-off"></i> {{ i18n.ts.channelCallLeave }}</MkButton>
			</template>
			<MkButton v-if="isAdmin && participantCount > 0" rounded danger @click="endCall()"><i class="ti ti-phone-off"></i> {{ i18n.ts._channel.endCall }}</MkButton>
		</div>
	</div>

	<div v-if="isActive && callSession.adminMuted" :class="$style.notice">
		<i class="ti ti-microphone-off"></i> {{ i18n.ts._channel.muteByAdmin }}
	</div>

	<div v-if="participantIds.length > 0" :class="$style.list">
		<button
			v-for="id in participantIds"
			:key="id"
			:class="[$style.participant, { [$style.clickable]: isAdmin && id !== $i?.id }]"
			:disabled="!isAdmin || id === $i?.id"
			@click="onTapParticipant($event, id)"
		>
			<div :class="[$style.avatarWrap, { [$style.speaking]: speakingIds.includes(id) }]">
				<MkAvatar v-if="users[id]" :user="users[id]" :decorations="[]" :class="$style.avatar" :link="false"/>
				<div v-else :class="$style.avatarPlaceholder"></div>
			</div>
			<div :class="$style.name">
				<MkUserName v-if="users[id]" :user="users[id]"/>
				<span v-else>…</span>
			</div>
			<i v-if="mutedIds.includes(id)" class="ti ti-microphone-off" :class="$style.mutedIcon"></i>
		</button>
	</div>
</div>
</template>

<script lang="ts" setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import * as Misskey from 'misskey-js';
import MkButton from '@/components/MkButton.vue';
import MkAvatar from '@/components/global/MkAvatar.vue';
import MkUserName from '@/components/global/MkUserName.vue';
import { i18n } from '@/i18n.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { callSession, joinCall, leaveCall, toggleMute, restoreIfJoined } from '@/utility/channel-call-session.js';
import { $i, iAmModerator } from '@/i.js';

const props = defineProps<{
	channel: Misskey.entities.Channel;
}>();

const POLL_INTERVAL_MS = 5 * 1000;

// この画面のチャンネルの参加者 (参加中のチャンネルなら、セッションの情報を使う)
const ownUserIds = ref<string[]>([]);
const ownMutedUserIds = ref<string[]>([]);
const users = ref<Record<string, Misskey.entities.User>>({});

const isActive = computed(() => callSession.joined && callSession.channelId === props.channel.id);
const participantIds = computed(() => (isActive.value ? callSession.participants : ownUserIds.value));
const participantCount = computed(() => participantIds.value.length);
const mutedIds = computed(() => (isActive.value ? callSession.mutedUserIds : ownMutedUserIds.value));
const speakingIds = computed(() => (isActive.value ? callSession.speakingUserIds : []));
// チャンネル管理者 (モデレーターも可)
const isAdmin = computed(() => $i != null && (props.channel.userId === $i.id || iAmModerator));

let pollTimer: number | null = null;
let unmounted = false;

async function refreshOwnState(): Promise<void> {
	const { userIds, mutedUserIds } = await misskeyApi('channels/call/state', { channelId: props.channel.id });
	if (unmounted) return;
	ownUserIds.value = userIds;
	ownMutedUserIds.value = mutedUserIds;
}

// 参加者の名前とアイコンを取得する (まだ取得していない人だけ)
watch(participantIds, async (ids) => {
	for (const id of ids) {
		if (users.value[id] != null) continue;
		misskeyApi('users/show', { userId: id }).then((user) => {
			users.value[id] = user;
		}).catch(() => {});
	}
}, { immediate: true });

function onTapParticipant(ev: MouseEvent, userId: string): void {
	if (!isAdmin.value || userId === $i?.id) return;
	const name = users.value[userId]?.name ?? users.value[userId]?.username ?? '';
	const muted = mutedIds.value.includes(userId);
	os.popupMenu([{
		text: i18n.ts._channel.blacklistAdd,
		icon: 'ti ti-user-cancel',
		action: () => blacklist(userId, name),
	}, {
		text: muted ? i18n.ts._channel.unmuteUser : i18n.ts._channel.muteUser,
		icon: muted ? 'ti ti-microphone' : 'ti ti-microphone-off',
		action: () => setMute(userId, !muted),
	}], ev.currentTarget as HTMLElement);
}

async function blacklist(userId: string, name: string): Promise<void> {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx._channel.blacklistConfirm({ name }),
	});
	if (canceled) return;
	await os.apiWithDialog('channels/blacklist/add', { channelId: props.channel.id, userId });
	await refreshOwnState().catch(() => {});
}

// 通話を強制終了する (参加中の全員が退出させられる)
async function endCall(): Promise<void> {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.ts._channel.endCallConfirm,
	});
	if (canceled) return;
	await os.apiWithDialog('channels/call/end', { channelId: props.channel.id });
	await refreshOwnState().catch(() => {});
}

async function setMute(userId: string, muted: boolean): Promise<void> {
	await os.apiWithDialog('channels/call/mute', { channelId: props.channel.id, userId, muted });
	await refreshOwnState().catch(() => {});
}

onMounted(() => {
	// リロードなどで参加中に戻った場合は、参加ボタンを出さずに通話へ戻る
	restoreIfJoined({ id: props.channel.id, name: props.channel.name }).catch(() => {});
	refreshOwnState().catch(() => {});
	pollTimer = window.setInterval(() => {
		refreshOwnState().catch(() => {});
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
	padding: var(--MI-margin);
}

.header {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: var(--MI-marginHalf);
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

.notice {
	margin-top: var(--MI-marginHalf);
	color: var(--MI_THEME-warn);
}

.list {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
	gap: var(--MI-margin);
	margin-top: var(--MI-margin);
}

.participant {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
	padding: 8px;
	border: none;
	border-radius: var(--MI-radius);
	background: transparent;
	color: var(--MI_THEME-fg);
	font: inherit;
	text-align: center;
	cursor: default;
	min-width: 0;
}

.clickable {
	cursor: pointer;

	&:hover {
		background: var(--MI_THEME-panelHighlight);
	}
}

.avatarWrap {
	border-radius: 50%;
	padding: 3px;
	transition: box-shadow 0.15s;
}

.speaking {
	box-shadow: 0 0 0 3px var(--MI_THEME-accent);
}

.avatar {
	width: 56px;
	height: 56px;
}

.avatarPlaceholder {
	width: 56px;
	height: 56px;
	border-radius: 50%;
	background: var(--MI_THEME-panel);
}

.name {
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.mutedIcon {
	color: var(--MI_THEME-warn);
}

</style>
