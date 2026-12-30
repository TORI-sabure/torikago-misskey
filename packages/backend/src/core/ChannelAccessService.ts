/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { ChannelsRepository, ChannelFollowingsRepository, ChannelInvitationsRepository } from '@/models/_.js';
import { bindThis } from '@/decorators.js';

/**
 * 非公開チャンネルの閲覧可否を判定する。
 * 閲覧できるのは、チャンネルの管理者、フォロー中 (参加中) のユーザー、有効な招待コードを持つユーザー。
 */
@Injectable()
export class ChannelAccessService {
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,

		@Inject(DI.channelInvitationsRepository)
		private channelInvitationsRepository: ChannelInvitationsRepository,
	) {}

	/** 招待コードが有効か (存在し、期限切れでないか) */
	@bindThis
	public async isValidInvitation(channelId: string, code: string): Promise<boolean> {
		const invitation = await this.channelInvitationsRepository.findOneBy({ channelId, code });
		return invitation != null && (invitation.expiresAt == null || invitation.expiresAt.getTime() > Date.now());
	}

	/** チャンネル単体 (情報) を閲覧してよいか */
	@bindThis
	public async canViewChannel(
		channel: { id: string; userId: string | null; isPrivate: boolean },
		me: { id: string } | null,
		invitationCode?: string | null,
	): Promise<boolean> {
		if (!channel.isPrivate) return true;
		if (me) {
			if (channel.userId === me.id) return true;
			const following = await this.channelFollowingsRepository.exists({ where: { followerId: me.id, followeeId: channel.id } });
			if (following) return true;
		}
		if (invitationCode != null && await this.isValidInvitation(channel.id, invitationCode)) return true;
		return false;
	}

	/**
	 * 閲覧できない非公開チャンネルの投稿を取り除く。
	 * 投稿に channel の情報が無くても、channelId から非公開かどうかを調べる。
	 */
	@bindThis
	public async filterHiddenNotes<T extends { channelId?: string | null }>(notes: T[], me: { id: string } | null): Promise<T[]> {
		const channelIds = [...new Set(notes.map(n => n.channelId).filter((id): id is string => id != null))];
		if (channelIds.length === 0) return notes;

		const privateChannels = await this.channelsRepository.find({
			where: { id: In(channelIds), isPrivate: true },
		});
		if (privateChannels.length === 0) return notes;

		const allowed = new Set<string>();
		if (me) {
			for (const channel of privateChannels) {
				if (channel.userId === me.id) allowed.add(channel.id);
			}
			const followings = await this.channelFollowingsRepository.find({
				where: { followerId: me.id, followeeId: In(privateChannels.map(c => c.id)) },
			});
			for (const following of followings) allowed.add(following.followeeId);
		}

		const hidden = new Set(privateChannels.map(c => c.id).filter(id => !allowed.has(id)));
		if (hidden.size === 0) return notes;
		return notes.filter(n => n.channelId == null || !hidden.has(n.channelId));
	}
}
