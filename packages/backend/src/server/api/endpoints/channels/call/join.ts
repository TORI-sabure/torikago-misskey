/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import ms from 'ms';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { In, IsNull } from 'typeorm';
import type { ChannelFollowingsRepository, ChannelsRepository, UsersRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { ChannelCallService } from '@/core/ChannelCallService.js';
import { ApiError } from '@/server/api/error.js';
import { NotificationService } from '@/core/NotificationService.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,
	prohibitMoved: true,
	kind: 'write:channels',

	// 参加のハートビートを兼ねるため、通常の間隔 (20秒ごと) より十分多く許可する
	limit: {
		duration: ms('1minute'),
		max: 30,
	},

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {
			// 参加後の、自分以外の参加者
			others: {
				type: 'array',
				items: { type: 'string', format: 'misskey:id' },
			},
		},
	},

	errors: {
		blacklisted: {
			message: 'You are blacklisted from this channel.',
			code: 'BLACKLISTED',
			id: '78309550-99ce-4099-aac8-82886ac0a355',
		},

		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'd2a8e3a2-7f4c-4e3b-9c5a-4d9f0b6e8c32',
		},

		notAMember: {
			message: 'You are not a member of this channel.',
			code: 'NOT_A_MEMBER',
			id: 'e3b9f4b3-8a5d-4f4c-8d6b-5e0a1c7f9d43',
		},

		callNotAvailable: {
			message: 'Calls are not available in this channel.',
			code: 'CALL_NOT_AVAILABLE',
			id: 'a7d1c2e4-3b5f-4e8a-9c1d-2f6e0b9a7c53',
		},

		callFull: {
			message: 'The call is full.',
			code: 'CALL_FULL',
			id: 'f4c0a5c4-9b6e-4a5d-9e7c-6f1b2d8a0e54',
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

		private channelCallService: ChannelCallService,
		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,
		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,
		private notificationService: NotificationService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (me && channel.blacklistedUserIds.includes(me.id)) {
				throw new ApiError(meta.errors.blacklisted);
			}
			if (!await this.channelCallService.isCallAvailable(channel.id)) {
				throw new ApiError(meta.errors.callNotAvailable);
			}
			if (!await this.channelCallService.isMember(channel.id, me.id)) {
				throw new ApiError(meta.errors.notAMember);
			}

			const result = await this.channelCallService.join(channel.id, me.id);
			if (!result.ok) {
				throw new ApiError(meta.errors.callFull);
			}
			if (result.started) {
				// 通話の開始を、フォロー中のローカルユーザーに通知する
				const followings = await this.channelFollowingsRepository.find({
					where: { followeeId: channel.id },
					select: { followerId: true },
				});
				const followerIds = followings.map(f => f.followerId).filter(id => id !== me.id);
				if (followerIds.length > 0) {
					const localUsers = await this.usersRepository.find({
						where: { id: In(followerIds), host: IsNull() },
						select: { id: true },
					});
					for (const user of localUsers) {
						this.notificationService.createNotification(user.id, 'channelCall', { channelId: channel.id }, me.id);
					}
				}
			}

			return { others: result.others };
		});
	}
}
