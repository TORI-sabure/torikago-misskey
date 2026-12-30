/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { ChannelsRepository, ChannelInvitationsRepository } from '@/models/_.js';
import { RoleService } from '@/core/RoleService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'read:channels',

	res: {
		type: 'array',
		optional: false, nullable: false,
		items: {
			type: 'object',
			optional: false, nullable: false,
			properties: {
				id: { type: 'string', optional: false, nullable: false, format: 'misskey:id' },
				code: { type: 'string', optional: false, nullable: false },
				createdAt: { type: 'string', optional: false, nullable: false, format: 'date-time' },
				expiresAt: { type: 'string', optional: false, nullable: true, format: 'date-time' },
			},
		},
	},

	errors: {
		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'b7d4e2a9-1c5f-4a8e-9d3b-0f6c2e8a1d74',
		},

		notAllowed: {
			message: 'You are not allowed to manage this channel.',
			code: 'NOT_ALLOWED',
			id: 'c5e1a8d3-6b2f-4f7e-8c9a-1d4b3f0e7a26',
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

		@Inject(DI.channelInvitationsRepository)
		private channelInvitationsRepository: ChannelInvitationsRepository,

		private roleService: RoleService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const channel = await this.channelsRepository.findOneBy({ id: ps.channelId });
			if (channel == null) {
				throw new ApiError(meta.errors.noSuchChannel);
			}
			if (channel.userId !== me.id && !await this.roleService.isModerator(me)) {
				throw new ApiError(meta.errors.notAllowed);
			}

			// 有効期限切れのものは除外する
			const invitations = await this.channelInvitationsRepository.createQueryBuilder('invitation')
				.where('invitation.channelId = :channelId', { channelId: channel.id })
				.andWhere('(invitation.expiresAt IS NULL OR invitation.expiresAt > :now)', { now: new Date() })
				.orderBy('invitation.createdAt', 'DESC')
				.limit(100)
				.getMany();

			return invitations.map(x => ({
				id: x.id,
				code: x.code,
				createdAt: x.createdAt.toISOString(),
				expiresAt: x.expiresAt?.toISOString() ?? null,
			}));
		});
	}
}
