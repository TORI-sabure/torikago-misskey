/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { LessThan } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { ChannelFollowRequestsRepository, ChannelsRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { RoleService } from '@/core/RoleService.js';
import { UserEntityService } from '@/core/entities/UserEntityService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'read:channels',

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
	},

	res: {
		type: 'array',
		optional: false, nullable: false,
		items: {
			type: 'object',
			optional: false, nullable: false,
			properties: {
				id: { type: 'string', optional: false, nullable: false, format: 'misskey:id' },
				createdAt: { type: 'string', optional: false, nullable: false, format: 'date-time' },
				follower: {
					type: 'object',
					optional: false, nullable: false,
					ref: 'UserLite',
				},
			},
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
		untilId: { type: 'string', format: 'misskey:id' },
		limit: { type: 'integer', minimum: 1, maximum: 100, default: 30 },
	},
	required: ['channelId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		@Inject(DI.channelFollowRequestsRepository)
		private channelFollowRequestsRepository: ChannelFollowRequestsRepository,

		private roleService: RoleService,
		private userEntityService: UserEntityService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (channel.userId !== me.id && !await this.roleService.isModerator(me)) {
				throw new ApiError(meta.errors.notAllowed);
			}

			const requests = await this.channelFollowRequestsRepository.find({
				where: {
					channelId: channel.id,
					...(ps.untilId ? { id: LessThan(ps.untilId) } : {}),
				},
				order: { id: 'DESC' },
				take: ps.limit,
			});

			// ブラックリストに入ったユーザーのリクエストは表示しない
			const visibleRequests = requests.filter(r => !channel.blacklistedUserIds.includes(r.followerId));

			const followers = await this.userEntityService.packMany(visibleRequests.map(r => r.followerId), me);
			const followerMap = new Map(followers.map(f => [f.id, f]));

			return visibleRequests.map(r => ({
				id: r.id,
				createdAt: r.createdAt.toISOString(),
				follower: followerMap.get(r.followerId)!,
			}));
		});
	}
}
