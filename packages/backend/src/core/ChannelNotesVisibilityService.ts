/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { ChannelFollowingsRepository, ChannelsRepository } from '@/models/_.js';
import { bindThis } from '@/decorators.js';

/**
 * 「ノートをチャンネルをフォロー中のユーザーのみに表示する」が有効なチャンネルのノートを、閲覧できないユーザーから隠す。
 * 閲覧できるのは、チャンネルの管理者とフォロー中のユーザー。
 */
@Injectable()
export class ChannelNotesVisibilityService {
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,
	) {}

	/** 閲覧できないチャンネルのノートを取り除く。投稿に channelId が無くても、チャンネルの設定から判定する */
	@bindThis
	public async filterHiddenNotes<T extends { channelId?: string | null }>(notes: T[], me: { id: string } | null): Promise<T[]> {
		const channelIds = [...new Set(notes.map(n => n.channelId).filter((id): id is string => id != null))];
		if (channelIds.length === 0) return notes;

		const restrictedChannels = await this.channelsRepository.find({
			where: { id: In(channelIds), notesFollowersOnly: true },
		});
		if (restrictedChannels.length === 0) return notes;

		const allowed = new Set<string>();
		if (me) {
			for (const channel of restrictedChannels) {
				if (channel.userId === me.id) allowed.add(channel.id);
			}
			const followings = await this.channelFollowingsRepository.find({
				where: { followerId: me.id, followeeId: In(restrictedChannels.map(c => c.id)) },
			});
			for (const following of followings) allowed.add(following.followeeId);
		}

		const hidden = new Set(restrictedChannels.map(c => c.id).filter(id => !allowed.has(id)));
		if (hidden.size === 0) return notes;
		return notes.filter(n => n.channelId == null || !hidden.has(n.channelId));
	}

	/** 指定したチャンネルのノートを、ユーザーが閲覧できるか */
	@bindThis
	public async canViewChannelNotes(channel: { id: string; userId: string | null; notesFollowersOnly: boolean }, me: { id: string } | null): Promise<boolean> {
		if (!channel.notesFollowersOnly) return true;
		if (me == null) return false;
		if (channel.userId === me.id) return true;
		return await this.channelFollowingsRepository.exists({ where: { followerId: me.id, followeeId: channel.id } });
	}
}
