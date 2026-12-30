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

	kind: 'write:channels',

	errors: {
		noSuchInvitation: {
			message: 'No such invitation.',
			code: 'NO_SUCH_INVITATION',
			id: 'd9f3b6e0-2a8c-4d1f-8e5b-7a0c3d9f2e18',
		},

		notAllowed: {
			message: 'You are not allowed to manage this channel.',
			code: 'NOT_ALLOWED',
			id: 'e4a7c2f8-5d1b-4b6e-9f0a-3c8d6e1b2a95',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		id: { type: 'string', format: 'misskey:id' },
	},
	required: ['id'],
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
			const invitation = await this.channelInvitationsRepository.findOneBy({ id: ps.id });
			if (invitation == null) {
				throw new ApiError(meta.errors.noSuchInvitation);
			}
			const channel = await this.channelsRepository.findOneBy({ id: invitation.channelId });
			if (channel == null || (channel.userId !== me.id && !await this.roleService.isModerator(me))) {
				throw new ApiError(meta.errors.notAllowed);
			}

			await this.channelInvitationsRepository.delete({ id: invitation.id });
		});
	}
}
