/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { reactive } from 'vue';
import { misskeyApi } from '@/utility/misskey-api.js';
import { useStream } from '@/stream.js';
import { ensureSignin } from '@/i.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';

/*
 * チャンネルのグループ通話のセッション。
 * 画面 (チャンネルページ) から独立して保持するため、モジュールスコープで状態と接続を持つ。
 * これにより、別の画面へ移動しても通話が切れず、上部の通話バーから操作できる。
 */

// 通話は音声のみ・メッシュ接続。接続の確立には STUN のみを使う (TURN は未設定)
const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
// 参加中のハートビート間隔と、参加者一覧の更新間隔
const HEARTBEAT_INTERVAL_MS = 20 * 1000;
const POLL_INTERVAL_MS = 5 * 1000;

const FULL_ERROR_ID = 'f4c0a5c4-9b6e-4a5d-9e7c-6f1b2d8a0e54';
const NOT_AVAILABLE_ERROR_ID = 'a7d1c2e4-3b5f-4e8a-9c1d-2f6e0b9a7c53';

export const callSession = reactive({
	// 参加中のチャンネル (参加していなければ null)
	channelId: null as string | null,
	channelName: '',
	joined: false,
	busy: false,
	muted: false,
	// 参加中チャンネルの参加者 (自分を含む)
	participants: [] as string[],
});

let localStream: MediaStream | null = null;
const peers = new Map<string, RTCPeerConnection>();
const makingOffer = new Map<string, boolean>();
const pendingCandidates = new Map<string, RTCIceCandidateInit[]>();
const remoteAudios = new Map<string, HTMLAudioElement>();
let heartbeatTimer: number | null = null;
let pollTimer: number | null = null;
let connected = false;

function ensureConnection(): void {
	if (connected) return;
	connected = true;
	useStream().useChannel('main').on('channelCallSignal', onSignal);
}

function startTimers(): void {
	stopTimers();
	heartbeatTimer = window.setInterval(() => {
		if (callSession.channelId == null) return;
		misskeyApi('channels/call/join', { channelId: callSession.channelId }).catch(() => {});
	}, HEARTBEAT_INTERVAL_MS);
	pollTimer = window.setInterval(() => {
		refreshSession().catch(() => {});
	}, POLL_INTERVAL_MS);
}

function stopTimers(): void {
	if (heartbeatTimer != null) window.clearInterval(heartbeatTimer);
	if (pollTimer != null) window.clearInterval(pollTimer);
	heartbeatTimer = null;
	pollTimer = null;
}

// 参加者一覧を更新し、退出した人の接続を閉じ、新しい人との接続を作る
async function refreshSession(): Promise<void> {
	const channelId = callSession.channelId;
	if (channelId == null || !callSession.joined) return;
	const { userIds } = await misskeyApi('channels/call/state', { channelId });
	if (callSession.channelId !== channelId || !callSession.joined) return;

	const me = ensureSignin();
	callSession.participants = userIds;
	for (const id of [...peers.keys()]) {
		if (!userIds.includes(id)) closePeer(id);
	}
	// ICE 失敗で閉じた後の再接続もここで作り直す
	for (const id of userIds) {
		if (id !== me.id && !peers.has(id)) createPeer(id);
	}
}

/**
 * 指定チャンネルの通話に参加する。別のチャンネルで通話中なら先に退出する。
 */
export async function joinCall(channel: { id: string; name: string }): Promise<void> {
	if (callSession.busy) return;
	if (callSession.joined && callSession.channelId === channel.id) return;
	if (callSession.joined) await leaveCall();

	const me = ensureSignin();
	callSession.busy = true;
	try {
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
		} catch {
			os.alert({ type: 'error', text: i18n.ts.channelCallNoMic });
			return;
		}

		let others: string[];
		try {
			({ others } = await misskeyApi('channels/call/join', { channelId: channel.id }));
		} catch (err) {
			stream.getTracks().forEach(t => t.stop());
			const id = err instanceof Object && 'id' in err ? (err as { id?: string }).id : undefined;
			let text: string;
			if (id === FULL_ERROR_ID) text = i18n.ts.channelCallFull;
			else if (id === NOT_AVAILABLE_ERROR_ID) text = i18n.ts.channelCallNotAvailable;
			else text = err instanceof Error ? err.message : String(err);
			os.alert({ type: 'error', text });
			return;
		}

		localStream = stream;
		callSession.channelId = channel.id;
		callSession.channelName = channel.name;
		callSession.joined = true;
		callSession.muted = false;
		callSession.participants = [me.id, ...others];
		ensureConnection();

		// 既に参加している人それぞれに接続を張る (接続は参加する側から開始する)
		for (const id of others) {
			createPeer(id);
		}
		startTimers();
	} finally {
		callSession.busy = false;
	}
}

export async function leaveCall(): Promise<void> {
	const channelId = callSession.channelId;
	if (!callSession.joined || channelId == null) return;

	callSession.busy = true;
	try {
		stopTimers();
		for (const id of [...peers.keys()]) closePeer(id);
		localStream?.getTracks().forEach(t => t.stop());
		localStream = null;
		callSession.joined = false;
		callSession.muted = false;
		callSession.participants = [];
		callSession.channelId = null;
		callSession.channelName = '';
		await misskeyApi('channels/call/leave', { channelId }).catch(() => {});
	} finally {
		callSession.busy = false;
	}
}

export function toggleMute(): void {
	callSession.muted = !callSession.muted;
	localStream?.getAudioTracks().forEach(t => { t.enabled = !callSession.muted; });
}

/**
 * 画面を開いたとき、サーバー上ではまだ参加中になっていれば (リロードなど) 通話へ戻る。
 * 参加中の状態を画面の表示だけで持つと、参加ボタンを押して二重参加してしまうため。
 */
export async function restoreIfJoined(channel: { id: string; name: string }): Promise<void> {
	const me = ensureSignin();
	const { userIds } = await misskeyApi('channels/call/state', { channelId: channel.id });
	if (userIds.includes(me.id) && !(callSession.joined && callSession.channelId === channel.id)) {
		await joinCall(channel);
	}
}

function sendSignal(toUserId: string, payload: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidate }): void {
	if (callSession.channelId == null) return;
	const c = payload.candidate?.toJSON();
	misskeyApi('channels/call/signal', {
		channelId: callSession.channelId,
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
	return ensureSignin().id < otherUserId;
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
	if (localStream == null || !callSession.joined || payload.channelId !== callSession.channelId) return;
	if (payload.description) {
		onDescription(payload.fromUserId, { type: payload.description.type as RTCSdpType, sdp: payload.description.sdp ?? undefined }).catch(() => {});
	} else if (payload.candidate) {
		onCandidate(payload.fromUserId, payload.candidate as RTCIceCandidateInit).catch(() => {});
	}
}
