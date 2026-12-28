/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { DI } from '@/di-symbols.js';
import type { ChannelFollowingsRepository } from '@/models/_.js';
import { bindThis } from '@/decorators.js';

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
	) {
	}

	@bindThis
	private key(channelId: string): string {
		return `channelCall:${channelId}`;
	}

	/** チャンネルのメンバー (フォロー中) かどうか */
	@bindThis
	public async isMember(channelId: string, userId: string): Promise<boolean> {
		return await this.channelFollowingsRepository.exists({
			where: { followerId: userId, followeeId: channelId },
		});
	}

	/** 通話に参加する (既に参加中ならハートビートの更新のみ)。参加後の、自分以外の参加者を返す */
	@bindThis
	public async join(channelId: string, userId: string): Promise<{ ok: true; others: string[] } | { ok: false }> {
		const key = this.key(channelId);
		const active = await this.listActive(channelId);
		if (!active.includes(userId) && active.length >= CHANNEL_CALL_MAX_PARTICIPANTS) {
			return { ok: false };
		}
		await this.redisClient.hset(key, userId, String(Date.now()));
		await this.redisClient.expire(key, KEY_TTL_SEC);
		return { ok: true, others: active.filter(id => id !== userId) };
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
