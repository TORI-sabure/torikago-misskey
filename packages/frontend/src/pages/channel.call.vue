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
		<MkButton v-if="!joined" primary rounded :disabled="busy" @click="join()"><i class="ti ti-phone"></i> {{ i18n.ts.channelCallJoin }}</MkButton>
		<template v-else>
			<MkButton rounded :disabled="busy" @click="toggleMute()"><i :class="muted ? 'ti ti-microphone-off' : 'ti ti-microphone'"></i> {{ muted ? i18n.ts.channelCallUnmute : i18n.ts.channelCallMute }}</MkButton>
			<MkButton rounded danger :disabled="busy" @click="leave()"><i class="ti ti-phone-off"></i> {{ i18n.ts.channelCallLeave }}</MkButton>
		</template>
	</div>
</div>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import * as Misskey from 'misskey-js';
import MkButton from '@/components/MkButton.vue';
import { i18n } from '@/i18n.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { useStream } from '@/stream.js';
import { ensureSignin } from '@/i.js';

const $i = ensureSignin();

const props = defineProps<{
	channel: Misskey.entities.Channel;
}>();

// 通話は音声のみ・メッシュ接続。接続の確立には STUN のみを使う (TURN は未設定)
const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
// 参加中のハートビート間隔と、参加者一覧の更新間隔
const HEARTBEAT_INTERVAL_MS = 20 * 1000;
const POLL_INTERVAL_MS = 5 * 1000;

const joined = ref(false);
const busy = ref(false);
const muted = ref(false);
// 通話中の参加者 (自分を含む場合がある)
const participants = ref<string[]>([]);
const participantCount = computed(() => participants.value.length);

let localStream: MediaStream | null = null;
const peers = new Map<string, RTCPeerConnection>();
const makingOffer = new Map<string, boolean>();
const pendingCandidates = new Map<string, RTCIceCandidateInit[]>();
const remoteAudios = new Map<string, HTMLAudioElement>();
let heartbeatTimer: number | null = null;
let pollTimer: number | null = null;
// アンマウント後に resolve した非同期処理が通話を開始しないようにする
let unmounted = false;

const connection = useStream().useChannel('main');
connection.on('channelCallSignal', onSignal);

function isInThisChannel(channelId: string): boolean {
	return channelId === props.channel.id;
}

async function refreshState(): Promise<void> {
	const { userIds } = await misskeyApi('channels/call/state', { channelId: props.channel.id });
	if (unmounted) return;
	participants.value = userIds;
	if (joined.value) {
		// 退出した参加者の接続を閉じる
		for (const id of [...peers.keys()]) {
			if (!userIds.includes(id)) closePeer(id);
		}
		// 接続が無い参加者へ (ICE 失敗で閉じた後の再接続もここで作り直す)
		for (const id of userIds) {
			if (id !== $i.id && !peers.has(id)) createPeer(id);
		}
	}
}

// 参加中だけ、ハートビートを送って参加状態を維持する (参加者一覧の更新は画面表示中ずっと行う)
function startHeartbeat(): void {
	heartbeatTimer = window.setInterval(() => {
		misskeyApi('channels/call/join', { channelId: props.channel.id }).catch(() => {});
	}, HEARTBEAT_INTERVAL_MS);
}

function stopHeartbeat(): void {
	if (heartbeatTimer != null) window.clearInterval(heartbeatTimer);
	heartbeatTimer = null;
}

async function join(): Promise<void> {
	if (busy.value || joined.value) return;
	busy.value = true;
	try {
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
		} catch {
			os.alert({ type: 'error', text: i18n.ts.channelCallNoMic });
			return;
		}
		if (unmounted) {
			stream.getTracks().forEach(t => t.stop());
			return;
		}
		localStream = stream;

		const { others } = await misskeyApi('channels/call/join', { channelId: props.channel.id }).catch((err) => {
			localStream?.getTracks().forEach(t => t.stop());
			localStream = null;
			throw err;
		});
		if (unmounted) {
			// 参加中にアンマウントされたら、参加を取り消す
			localStream?.getTracks().forEach(t => t.stop());
			localStream = null;
			misskeyApi('channels/call/leave', { channelId: props.channel.id }).catch(() => {});
			return;
		}
		joined.value = true;
		participants.value = [$i.id, ...others];

		// 既に参加している人それぞれに接続を張る (接続は参加する側から開始する)
		for (const id of others) {
			createPeer(id);
		}
		startHeartbeat();
	} catch (err) {
		localStream?.getTracks().forEach(t => t.stop());
		localStream = null;
		const isFull = err instanceof Object && 'id' in err && (err as { id?: string }).id === 'f4c0a5c4-9b6e-4a5d-9e7c-6f1b2d8a0e54';
		os.alert({ type: 'error', text: isFull ? i18n.ts.channelCallFull : (err instanceof Error ? err.message : String(err)) });
	} finally {
		busy.value = false;
	}
}

async function leave(): Promise<void> {
	if (busy.value) return;
	busy.value = true;
	try {
		stopHeartbeat();
		for (const id of [...peers.keys()]) closePeer(id);
		localStream?.getTracks().forEach(t => t.stop());
		localStream = null;
		joined.value = false;
		muted.value = false;
		await misskeyApi('channels/call/leave', { channelId: props.channel.id }).catch(() => {});
		await refreshState().catch(() => {});
	} finally {
		busy.value = false;
	}
}

function toggleMute(): void {
	muted.value = !muted.value;
	localStream?.getAudioTracks().forEach(t => { t.enabled = !muted.value; });
}

function sendSignal(toUserId: string, payload: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidate }): void {
	const c = payload.candidate?.toJSON();
	misskeyApi('channels/call/signal', {
		channelId: props.channel.id,
		toUserId,
		description: payload.description ? { type: payload.description.type ?? '', sdp: payload.description.sdp } : undefined,
		candidate: c ? { candidate: c.candidate ?? '', sdpMid: c.sdpMid ?? null, sdpMLineIndex: c.sdpMLineIndex ?? null } : undefined,
	}).catch(() => {
		// 相手が退出済みなどで中継できないことがある。次の参加者一覧の更新で整合する
	});
}

function createPeer(userId: string): RTCPeerConnection {
	const existing = peers.get(userId);
	if (existing) return existing;

	const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
	peers.set(userId, pc);
	makingOffer.set(userId, false);

	localStream?.getTracks().forEach(track => {
		if (localStream) pc.addTrack(track, localStream);
	});

	pc.onicecandidate = (ev) => {
		if (ev.candidate) sendSignal(userId, { candidate: ev.candidate });
	};

	pc.ontrack = (ev) => {
		attachRemote(userId, ev.streams[0] ?? new MediaStream([ev.track]));
	};

	pc.onnegotiationneeded = async () => {
		try {
			makingOffer.set(userId, true);
			await pc.setLocalDescription();
			if (pc.localDescription) sendSignal(userId, { description: pc.localDescription });
		} catch {
			// 次の negotiationneeded で再試行される
		} finally {
			makingOffer.set(userId, false);
		}
	};

	pc.onconnectionstatechange = () => {
		if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
			closePeer(userId);
		}
	};

	return pc;
}

function attachRemote(userId: string, stream: MediaStream): void {
	let audio = remoteAudios.get(userId);
	if (!audio) {
		audio = window.document.createElement('audio');
		audio.autoplay = true;
		audio.style.display = 'none';
		window.document.body.appendChild(audio);
		remoteAudios.set(userId, audio);
	}
	audio.srcObject = stream;
}

function closePeer(userId: string): void {
	const pc = peers.get(userId);
	if (pc) {
		pc.onicecandidate = null;
		pc.ontrack = null;
		pc.onnegotiationneeded = null;
		pc.onconnectionstatechange = null;
		pc.close();
	}
	peers.delete(userId);
	makingOffer.delete(userId);
	pendingCandidates.delete(userId);

	const audio = remoteAudios.get(userId);
	if (audio) {
		audio.srcObject = null;
		audio.remove();
	}
	remoteAudios.delete(userId);
}

// 同時に offer が衝突したとき、片方だけが譲る (polite)。ID の大小で決めるので両端末で一致する
function isPolite(otherUserId: string): boolean {
	return $i.id < otherUserId;
}

async function onDescription(fromUserId: string, description: RTCSessionDescriptionInit): Promise<void> {
	const pc = createPeer(fromUserId);
	const offerCollision = description.type === 'offer' && (makingOffer.get(fromUserId) === true || pc.signalingState !== 'stable');
	const ignoreOffer = !isPolite(fromUserId) && offerCollision;
	if (ignoreOffer) return;

	await pc.setRemoteDescription(description);

	const queued = pendingCandidates.get(fromUserId) ?? [];
	pendingCandidates.delete(fromUserId);
	for (const c of queued) {
		await pc.addIceCandidate(c).catch(() => {});
	}

	if (description.type === 'offer') {
		await pc.setLocalDescription();
		if (pc.localDescription) sendSignal(fromUserId, { description: pc.localDescription });
	}
}

async function onCandidate(fromUserId: string, candidate: RTCIceCandidateInit): Promise<void> {
	const pc = peers.get(fromUserId);
	if (!pc || pc.remoteDescription == null) {
		const queued = pendingCandidates.get(fromUserId) ?? [];
		queued.push(candidate);
		pendingCandidates.set(fromUserId, queued);
		return;
	}
	await pc.addIceCandidate(candidate).catch(() => {});
}

function onSignal(payload: { channelId: string; fromUserId: string; description?: { type: string; sdp?: string | null } | null; candidate?: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null } | null }): void {
	if (localStream == null || !isInThisChannel(payload.channelId)) return;
	if (payload.description) {
		onDescription(payload.fromUserId, { type: payload.description.type as RTCSdpType, sdp: payload.description.sdp ?? undefined }).catch(() => {});
	} else if (payload.candidate) {
		onCandidate(payload.fromUserId, payload.candidate as RTCIceCandidateInit).catch(() => {});
	}
}

onMounted(() => {
	refreshState().catch(() => {});
	pollTimer = window.setInterval(() => {
		refreshState().catch(() => {});
	}, POLL_INTERVAL_MS);
});

onUnmounted(() => {
	unmounted = true;
	if (pollTimer != null) window.clearInterval(pollTimer);
	pollTimer = null;
	if (joined.value || localStream != null) {
		// 画面を離れたら自動で退出する
		stopHeartbeat();
		for (const id of [...peers.keys()]) closePeer(id);
		localStream?.getTracks().forEach(t => t.stop());
		localStream = null;
		misskeyApi('channels/call/leave', { channelId: props.channel.id }).catch(() => {});
	}
	stopHeartbeat();
	connection.dispose();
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
