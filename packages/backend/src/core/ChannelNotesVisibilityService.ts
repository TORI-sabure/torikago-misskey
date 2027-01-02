/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { ChannelFollowingsRepository, ChannelsRepository } from '@/models/_.js';
import { bindThis } from '@/decorators.js';

type ChannelVisibilityTarget = {
	id: string;
	userId: string | null;
	notesFollowersOnly: boolean;
	blacklistedUserIds: string[];
};

/**
 * チャンネルのノートを、閲覧できないユーザーから隠す。
 * - ブラックリストに入ったユーザーには、そのチャンネルのノートを表示しない
 * - 「ノートをチャンネルをフォロー中のユーザーのみに表示する」が有効なチャンネルは、管理者とフォロー中のユーザー以外に表示しない
 */
@Injectable()
export class ChannelNotesVisibilityService {
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,
	) {}

	/** 閲覧できないチャンネルのノートを取り除く。投稿に channelId が無いものはそのまま残す */
	@bindThis
	public async filterHiddenNotes<T extends { channelId?: string | null }>(notes: T[], me: { id: string } | null): Promise<T[]> {
		const channelIds = [...new Set(notes.map(n => n.channelId).filter((id): id is string => id != null))];
		if (channelIds.length === 0) return notes;

		const channels = await this.channelsRepository.find({
			where: { id: In(channelIds) },
			select: { id: true, userId: true, notesFollowersOnly: true, blacklistedUserIds: true },
		});
		const hidden = await this.resolveHiddenChannelIds(channels, me);
		if (hidden.size === 0) return notes;
		return notes.filter(n => n.channelId == null || !hidden.has(n.channelId));
	}

	/** 指定したチャンネルのノートを、ユーザーが閲覧できるか */
	@bindThis
	public async canViewChannelNotes(channel: ChannelVisibilityTarget, me: { id: string } | null): Promise<boolean> {
		const hidden = await this.resolveHiddenChannelIds([channel], me);
		return !hidden.has(channel.id);
	}

	private async resolveHiddenChannelIds(channels: ChannelVisibilityTarget[], me: { id: string } | null): Promise<Set<string>> {
		const hidden = new Set<string>();

		// ブラックリストは、ログインしていてもしていなくても、まず判定する
		for (const channel of channels) {
			if (me != null && channel.blacklistedUserIds.includes(me.id)) {
				hidden.add(channel.id);
			}
		}

		const restricted = channels.filter(c => c.notesFollowersOnly && !hidden.has(c.id));
		if (restricted.length === 0) return hidden;

		// 非ログインのユーザーは、フォロワー限定のチャンネルのノートを見られない
		if (me == null) {
			for (const channel of restricted) hidden.add(channel.id);
			return hidden;
		}

		const allowed = new Set<string>();
		for (const channel of restricted) {
			if (channel.userId === me.id) allowed.add(channel.id);
		}
		const followings = await this.channelFollowingsRepository.find({
			where: { followerId: me.id, followeeId: In(restricted.map(c => c.id)) },
		});
		for (const following of followings) allowed.add(following.followeeId);

		for (const channel of restricted) {
			if (!allowed.has(channel.id)) hidden.add(channel.id);
		}
		return hidden;
	}
}
