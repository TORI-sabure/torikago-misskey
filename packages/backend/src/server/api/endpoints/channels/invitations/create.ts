/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { ChannelsRepository, ChannelInvitationsRepository } from '@/models/_.js';
import { RoleService } from '@/core/RoleService.js';
import { IdService } from '@/core/IdService.js';
import { secureRndstr } from '@/misc/secure-rndstr.js';
import { ApiError } from '@/server/api/error.js';

/** 招待リンクの既定の有効期限 (5日、分単位) */
const DEFAULT_EXPIRES_IN_MINUTES = 5 * 24 * 60;

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'write:channels',

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {
			id: { type: 'string', optional: false, nullable: false, format: 'misskey:id' },
			code: { type: 'string', optional: false, nullable: false },
			createdAt: { type: 'string', optional: false, nullable: false, format: 'date-time' },
			expiresAt: { type: 'string', optional: false, nullable: true, format: 'date-time' },
		},
	},

	errors: {
		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'f3a9c1d2-4b7e-4f60-9a1c-2d8e5b7f0c91',
		},

		notAllowed: {
			message: 'You are not allowed to manage this channel.',
			code: 'NOT_ALLOWED',
			id: 'a2c8e5f1-7d3b-4e9a-8b0f-6c1d4e2a9b57',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
		// 有効期限 (分)。未指定は5日、null は無期限
		expiresInMinutes: { type: 'integer', nullable: true, minimum: 10 },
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

			const createdAt = new Date();
			const minutes = ps.expiresInMinutes === undefined ? DEFAULT_EXPIRES_IN_MINUTES : ps.expiresInMinutes;
			const expiresAt = minutes == null ? null : new Date(createdAt.getTime() + minutes * 60 * 1000);

			const invitation = {
				id: this.idService.gen(createdAt.getTime()),
				createdAt,
				expiresAt,
				channelId: channel.id,
				createdById: me.id,
				code: secureRndstr(32),
			};
			await this.channelInvitationsRepository.insert(invitation);

			return {
				id: invitation.id,
				code: invitation.code,
				createdAt: createdAt.toISOString(),
				expiresAt: expiresAt?.toISOString() ?? null,
			};
		});
	}
}
