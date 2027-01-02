/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { BlockingsRepository, ChannelFollowingsRepository, ChannelFollowRequestsRepository, ChannelsRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { ChannelFollowingService } from '@/core/ChannelFollowingService.js';
import { IdService } from '@/core/IdService.js';
import { NotificationService } from '@/core/NotificationService.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { isDuplicateKeyValueError } from '@/misc/is-duplicate-key-value-error.js';
import { ApiError } from '../../error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	prohibitMoved: true,

	kind: 'write:channels',

	errors: {
		blacklisted: {
			message: 'You are blacklisted from this channel.',
			code: 'BLACKLISTED',
			id: 'b12baf73-a4f4-4076-8c3c-988350143e9f',
		},

		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'c0031718-d573-4e85-928e-10039f1fbb68',
		},
		alreadyFollowing: {
			message: 'You are already following that channel.',
			code: 'ALREADY_FOLLOWING',
			id: '7db31665-651e-40c1-8e6e-28e9ad829a2d',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
	},
	required: ['channelId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,

		@Inject(DI.channelFollowRequestsRepository)
		private channelFollowRequestsRepository: ChannelFollowRequestsRepository,

		@Inject(DI.blockingsRepository)
		private blockingsRepository: BlockingsRepository,

		private channelFollowingService: ChannelFollowingService,
		private notificationService: NotificationService,
		private idService: IdService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({
				id: ps.channelId,
			});

			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			// ブロックされた相手の扱い:
			// - フォロー承認制のチャンネルでは、申請が届いたように見せる (申請は作らず、管理者にも通知しない)
			// - それ以外のチャンネルではフォローできない
			const blacklisted = channel.blacklistedUserIds.includes(me.id);
			const approvalRequired = channel.followApprovalRequired && channel.userId !== me.id;
			const ownerBlocked = approvalRequired && channel.userId != null
				&& await this.blockingsRepository.exists({ where: { blockerId: channel.userId, blockeeId: me.id } });
			if (blacklisted || ownerBlocked) {
				if (approvalRequired) return;
				throw new ApiError(meta.errors.blacklisted);
			}

			// フォロー承認制のチャンネルは、フォローの代わりにフォローリクエストを作り、管理者に通知する (管理者自身は承認不要)
			if (channel.followApprovalRequired && channel.userId !== me.id) {
				if (await this.channelFollowingsRepository.exists({ where: { followerId: me.id, followeeId: channel.id } })) {
					throw new ApiError(meta.errors.alreadyFollowing);
				}

				try {
					await this.channelFollowRequestsRepository.insert({
						id: this.idService.gen(),
						createdAt: new Date(),
						channelId: channel.id,
						followerId: me.id,
					});
				} catch (e) {
					// 既にリクエスト済みの場合は何もしない (重複通知を防ぐ)
					if (isDuplicateKeyValueError(e)) return;
					throw e;
				}

				if (channel.userId != null) {
					this.notificationService.createNotification(channel.userId, 'receiveChannelFollowRequest', {
						channelId: channel.id,
					}, me.id);
				}
				return;
			}

			try {
				await this.channelFollowingService.follow(me, channel);
			} catch (e) {
				if (e instanceof IdentifiableError) {
					if (e.id === '6e335e39-0203-4418-a936-b3f2dc987845') throw new ApiError(meta.errors.alreadyFollowing);
				}
				throw e;
			}
		});
	}
}
