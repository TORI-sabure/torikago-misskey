/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { ChannelFollowRequestsRepository, ChannelsRepository, UsersRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { RoleService } from '@/core/RoleService.js';
import { ChannelFollowingService } from '@/core/ChannelFollowingService.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { ApiError } from '@/server/api/error.js';
import { NotificationService } from '@/core/NotificationService.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'write:channels',

	errors: {
		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'c0031718-d573-4e85-928e-10039f1fbb68',
		},
		notAllowed: {
			message: 'You are not allowed to manage this channel.',
			code: 'NOT_ALLOWED',
			id: '3b0c1f4e-8a62-4d7e-9f15-2c6a8e0d4b71',
		},
		noSuchRequest: {
			message: 'No such follow request.',
			code: 'NO_SUCH_REQUEST',
			id: '5d2e8a91-6c4f-4b07-a3e1-9f0b7c2d8e44',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
		userId: { type: 'string', format: 'misskey:id' },
	},
	required: ['channelId', 'userId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		@Inject(DI.channelFollowRequestsRepository)
		private channelFollowRequestsRepository: ChannelFollowRequestsRepository,

		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		private roleService: RoleService,
		private channelFollowingService: ChannelFollowingService,
		private notificationService: NotificationService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (channel.userId !== me.id && !await this.roleService.isModerator(me)) {
				throw new ApiError(meta.errors.notAllowed);
			}

			const request = await this.channelFollowRequestsRepository.findOneBy({ channelId: channel.id, followerId: ps.userId });
			if (request == null) {
				throw new ApiError(meta.errors.noSuchRequest);
			}
			await this.channelFollowRequestsRepository.delete(request.id);
			if (channel.blacklistedUserIds.includes(ps.userId)) {
				throw new ApiError(meta.errors.noSuchRequest);
			}

			const follower = await this.usersRepository.findOneByOrFail({ id: ps.userId });
			try {
				await this.channelFollowingService.follow(follower, channel);
			} catch (e) {
				// 既にフォローしている場合は、リクエストの削除だけで成功扱いにする
				if (!(e instanceof IdentifiableError) || e.id !== '6e335e39-0203-4418-a936-b3f2dc987845') throw e;
			}

			this.notificationService.createNotification(follower.id, 'channelFollowRequestAccepted', {
				channelId: channel.id,
			}, me.id);
		});
	}
}
