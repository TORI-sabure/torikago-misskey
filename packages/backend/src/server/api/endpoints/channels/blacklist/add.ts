/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { ChannelFollowRequestsRepository, ChannelsRepository, UsersRepository } from '@/models/_.js';
import { ChannelFollowingService } from '@/core/ChannelFollowingService.js';
import { RoleService } from '@/core/RoleService.js';
import { ChannelCallService } from '@/core/ChannelCallService.js';
import { GlobalEventService } from '@/core/GlobalEventService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'write:channels',

	errors: {
		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'd2a8e3a2-7f4c-4e3b-9c5a-4d9f0b6e8c32',
		},

		notAllowed: {
			message: 'You are not allowed to manage this channel.',
			code: 'NOT_ALLOWED',
			id: '0a6e7d4c-2b8f-4c1e-9d3a-5f7b8c9d0e12',
		},

		noSuchUser: {
			message: 'No such user.',
			code: 'NO_SUCH_USER',
			id: 'af7a7e2e-7d6c-4c3b-8b1f-9e0d2c3b4a51',
		},

		cannotBlacklistOwner: {
			message: 'You cannot blacklist the owner of this channel.',
			code: 'CANNOT_BLACKLIST_OWNER',
			id: 'c4d2e1f0-3a5b-4c6d-9e8f-0a1b2c3d4e5f',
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

		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		@Inject(DI.channelFollowRequestsRepository)
		private channelFollowRequestsRepository: ChannelFollowRequestsRepository,

		private roleService: RoleService,
		private channelCallService: ChannelCallService,
		private globalEventService: GlobalEventService,
		private channelFollowingService: ChannelFollowingService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (channel.userId !== me.id && !await this.roleService.isModerator(me)) {
				throw new ApiError(meta.errors.notAllowed);
			}
			const user = await this.usersRepository.findOneBy({ id: ps.userId });
			if (user == null) {
				throw new ApiError(meta.errors.noSuchUser);
			}
			if (ps.userId === channel.userId) {
				throw new ApiError(meta.errors.cannotBlacklistOwner);
			}

			if (!channel.blacklistedUserIds.includes(ps.userId)) {
				await this.channelsRepository.update({ id: channel.id }, {
					blacklistedUserIds: [...channel.blacklistedUserIds, ps.userId],
				});
			}

			// ブラックリストに入ったユーザーは、フォローを解除し、保留中のフォローリクエストも取り消す
			await this.channelFollowingService.unfollow({ id: user.id }, channel);
			await this.channelFollowRequestsRepository.delete({ channelId: channel.id, followerId: user.id });

			// 通話中なら、即時に退出させる
			if ((await this.channelCallService.listActive(channel.id)).includes(ps.userId)) {
				await this.channelCallService.leave(channel.id, ps.userId);
				this.globalEventService.publishMainStream(ps.userId, 'channelCallKicked', { channelId: channel.id });
			}
		});
	}
}
