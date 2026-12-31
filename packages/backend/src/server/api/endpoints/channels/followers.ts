/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { LessThan } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { ChannelFollowingsRepository, ChannelsRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { RoleService } from '@/core/RoleService.js';
import { UserEntityService } from '@/core/entities/UserEntityService.js';
import { ApiError } from '@/server/api/error.js';
import { IdService } from '@/core/IdService.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'read:channels',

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

		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,

		private roleService: RoleService,
		private userEntityService: UserEntityService,
		private idService: IdService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (channel.userId !== me.id && !await this.roleService.isModerator(me)) {
				throw new ApiError(meta.errors.notAllowed);
			}

			const followings = await this.channelFollowingsRepository.find({
				where: {
					followeeId: channel.id,
					...(ps.untilId ? { id: LessThan(ps.untilId) } : {}),
				},
				order: { id: 'DESC' },
				take: ps.limit,
			});

			const followers = await this.userEntityService.packMany(followings.map(f => f.followerId), me);
			const followerMap = new Map(followers.map(f => [f.id, f]));

			return followings.map(f => ({
				id: f.id,
				createdAt: this.idService.parse(f.id).date.toISOString(),
				follower: followerMap.get(f.followerId)!,
			}));
		});
	}
}
