/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { ChannelsRepository } from '@/models/_.js';
import { ChannelEntityService } from '@/core/entities/ChannelEntityService.js';
import { DI } from '@/di-symbols.js';
import { ApiError } from '../../error.js';
import { ChannelAccessService } from '@/core/ChannelAccessService.js';

export const meta = {
	tags: ['channels'],

	requireCredential: false,

	res: {
		type: 'object',
		optional: false, nullable: false,
		ref: 'Channel',
	},

	errors: {
		blacklisted: {
			message: 'You are blacklisted from this channel.',
			code: 'BLACKLISTED',
			id: '39d4cba4-56dc-48d1-b382-d0549988d081',
		},

		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: '6f6c314b-7486-4897-8966-c04a66a02923',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
		// 非公開チャンネルを、招待リンクから開いたときの招待コード
		invitationCode: { type: 'string', nullable: true, minLength: 1, maxLength: 64 },
	},
	required: ['channelId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,

		private channelEntityService: ChannelEntityService,
		private channelAccessService: ChannelAccessService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({
				id: ps.channelId,
			});

			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (me && channel.blacklistedUserIds.includes(me.id)) {
				throw new ApiError(meta.errors.blacklisted);
			}

			if (me && channel.blacklistedUserIds.includes(me.id)) {
				throw new ApiError(meta.errors.blacklisted);
			}
			// 非公開チャンネルは、メンバー・管理者・有効な招待コードの持ち主以外には存在しないものとして扱う
			if (!await this.channelAccessService.canViewChannel(channel, me, ps.invitationCode)) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			return await this.channelEntityService.pack(channel, me, true);
		});
	}
}
