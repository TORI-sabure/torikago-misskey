/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { DI } from '@/di-symbols.js';
import type { ChannelFollowingsRepository, ChannelsRepository } from '@/models/_.js';
import type { MiMeta } from '@/models/Meta.js';
import type { MiChannel } from '@/models/Channel.js';
import { MetaService } from '@/core/MetaService.js';
import { bindThis } from '@/decorators.js';

/**
 * チャンネル内通話が利用できるか。
 * サーバーの設定 (全体の許可/不許可と、対象チャンネルの許可/不許可) と、チャンネル管理者の設定の AND で判定する。
 * チャンネル管理者の設定はサーバーの設定を上書きできない。
 */
export function isChannelCallAvailable(meta: Pick<MiMeta, 'channelCallEnabled' | 'channelCallAllowedChannelIds' | 'channelCallDeniedChannelIds'>, channel: Pick<MiChannel, 'id' | 'callEnabled'>): boolean {
	const serverAllowed = meta.channelCallDeniedChannelIds.includes(channel.id)
		? false
		: meta.channelCallAllowedChannelIds.includes(channel.id)
			? true
			: meta.channelCallEnabled;
	return serverAllowed && channel.callEnabled;
}

// 参加者の最終ハートビートからこの時間が過ぎたら、退出したものとみなす
const STALE_MS = 60 * 1000;
// 通話の参加者上限 (メッシュ接続のため少人数に抑える)
export const CHANNEL_CALL_MAX_PARTICIPANTS = 10;
// 通話が誰もいなくなっても残るキーの寿命
const KEY_TTL_SEC = 60 * 60;

/**
 * チャンネルのグループ通話の参加者を Redis で管理する。
 * 参加者は userId → 最終ハートビート時刻 (ms) のハッシュとして保持する。
 */
@Injectable()
export class ChannelCallService {
	constructor(
		@Inject(DI.redis)
		private redisClient: Redis.Redis,

		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,
		private metaService: MetaService,
	) {
	}

	@bindThis
	private key(channelId: string): string {
		return `channelCall:${channelId}`;
	}

	/** 通話に参加できるか (設定により、フォロー中のユーザーのみ、またはチャンネルを見られる全ユーザー) */
	@bindThis
	public async isCallAvailable(channelId: string): Promise<boolean> {
		const channel = await this.channelsRepository.findOne({
			where: { id: channelId },
			select: { id: true, callEnabled: true },
		});
		if (channel == null) return false;
		return isChannelCallAvailable(await this.metaService.fetch(), channel);
	}

	@bindThis
	public async isMember(channelId: string, userId: string): Promise<boolean> {
		if (!await this.isCallAvailable(channelId)) return false;

		const channel = await this.channelsRepository.findOne({
			where: { id: channelId },
			select: { id: true, callFollowersOnly: true },
		});
		if (channel == null) return false;
		if (!channel.callFollowersOnly) return true;

		return await this.channelFollowingsRepository.exists({
			where: { followerId: userId, followeeId: channelId },
		});
	}

	/** 通話に参加する (既に参加中ならハートビートの更新のみ)。参加後の、自分以外の参加者を返す */
	@bindThis
	public async join(channelId: string, userId: string): Promise<{ ok: true; others: string[]; started: boolean } | { ok: false }> {
		const key = this.key(channelId);
		const active = await this.listActive(channelId);
		if (!active.includes(userId) && active.length >= CHANNEL_CALL_MAX_PARTICIPANTS) {
			return { ok: false };
		}
		await this.redisClient.hset(key, userId, String(Date.now()));
		await this.redisClient.expire(key, KEY_TTL_SEC);
		// 誰も参加していない状態からの参加のみ通話の開始とみなす (ハートビートでは開始扱いにしない)
		return { ok: true, others: active.filter(id => id !== userId), started: active.length === 0 };
	}

	private mutedKey(channelId: string): string {
		return `channelCallMuted:${channelId}`;
	}

	/** 管理者によってミュートされている参加者の一覧 */
	@bindThis
	public async listMuted(channelId: string): Promise<string[]> {
		return await this.redisClient.smembers(this.mutedKey(channelId));
	}

	@bindThis
	public async setMuted(channelId: string, userId: string, muted: boolean): Promise<void> {
		if (muted) {
			await this.redisClient.sadd(this.mutedKey(channelId), userId);
			await this.redisClient.expire(this.mutedKey(channelId), KEY_TTL_SEC);
		} else {
			await this.redisClient.srem(this.mutedKey(channelId), userId);
		}
	}

	/** 通話を強制終了する (参加者全員を退出させる)。退出させた参加者の userId の一覧を返す */
	@bindThis
	public async end(channelId: string): Promise<string[]> {
		const key = this.key(channelId);
		const userIds = await this.redisClient.hkeys(key);
		await this.redisClient.del(key);
		return userIds;
	}

	/** サーバー内のすべての通話を終了する。終了した通話ごとの、チャンネルと参加者 userId の一覧を返す */
	@bindThis
	public async endAll(): Promise<{ channelId: string; userIds: string[] }[]> {
		const prefix = 'channelCall:';
		// 接続の keyPrefix は SCAN の MATCH に自動では付かないため、自分で付ける。返ってきたキーからは外して使う
		const keyPrefix = this.redisClient.options.keyPrefix ?? '';
		const ended: { channelId: string; userIds: string[] }[] = [];
		let cursor = '0';
		do {
			const [next, keys] = await this.redisClient.scan(cursor, 'MATCH', `${keyPrefix}${prefix}*`, 'COUNT', 100);
			cursor = next;
			for (const fullKey of keys) {
				const key = fullKey.slice(keyPrefix.length);
				const userIds = await this.redisClient.hkeys(key);
				await this.redisClient.del(key);
				ended.push({ channelId: key.slice(prefix.length), userIds });
			}
		} while (cursor !== '0');
		return ended;
	}

	/** 通話から退出する */
	@bindThis
	public async leave(channelId: string, userId: string): Promise<void> {
		await this.redisClient.hdel(this.key(channelId), userId);
	}

	/** 参加中 (ハートビートが新しい) の参加者 userId の一覧。古いものは取り除く */
	@bindThis
	public async listActive(channelId: string): Promise<string[]> {
		const key = this.key(channelId);
		const all = await this.redisClient.hgetall(key);
		const now = Date.now();
		const active: string[] = [];
		const stale: string[] = [];
		for (const [userId, lastSeen] of Object.entries(all)) {
			if (now - Number(lastSeen) > STALE_MS) {
				stale.push(userId);
			} else {
				active.push(userId);
			}
		}
		if (stale.length > 0) {
			await this.redisClient.hdel(key, ...stale);
		}
		return active;
	}
}
