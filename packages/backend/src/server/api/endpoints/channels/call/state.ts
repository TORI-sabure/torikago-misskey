/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { ChannelsRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { ChannelCallService } from '@/core/ChannelCallService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'read:channels',

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {
			userIds: {
				type: 'array',
				items: { type: 'string', format: 'misskey:id' },
			},
			mutedUserIds: {
				type: 'array',
				items: { type: 'string', format: 'misskey:id' },
			},
		},
	},

	errors: {
		blacklisted: {
			message: 'You are blacklisted from this channel.',
			code: 'BLACKLISTED',
			id: '2c8f6a1e-5d7b-4f3a-9b2e-7a1c4d8e0f63',
		},

		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'b0e6c1e0-5d2a-4c1f-9a3e-2b7d8f4c6a10',
		},

		notAMember: {
			message: 'You are not a member of this channel.',
			code: 'NOT_A_MEMBER',
			id: 'c1f7d2f1-6e3b-4d2a-8b4f-3c8e9a5d7b21',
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
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (me && channel.blacklistedUserIds.includes(me.id)) {
				throw new ApiError(meta.errors.blacklisted);
			}
			if (!await this.channelCallService.isMember(channel.id, me.id)) {
				throw new ApiError(meta.errors.notAMember);
			}

			const userIds = await this.channelCallService.listActive(channel.id);
			const mutedUserIds = await this.channelCallService.listMuted(channel.id);
			return { userIds, mutedUserIds };
		});
	}
}
