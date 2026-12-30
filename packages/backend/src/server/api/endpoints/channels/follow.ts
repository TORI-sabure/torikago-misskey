/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import type { ChannelsRepository, ChannelFollowingsRepository, ChannelInvitationsRepository } from '@/models/_.js';
import { DI } from '@/di-symbols.js';
import { ChannelFollowingService } from '@/core/ChannelFollowingService.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { ApiError } from '../../error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	prohibitMoved: true,

	kind: 'write:channels',

	errors: {
		blacklisted: {
			message: 'You are blacklisted from this channel.',
			code: 'BLACKLISTED',
			id: 'b12baf73-a4f4-4076-8c3c-988350143e9f',
		},

		noSuchChannel: {
			message: 'No such channel.',
			code: 'NO_SUCH_CHANNEL',
			id: 'c0031718-d573-4e85-928e-10039f1fbb68',
		},
		invitationRequired: {
			message: 'This channel is private. An invitation link is required to join.',
			code: 'INVITATION_REQUIRED',
			id: '4f0c1b7e-6d2a-4e8b-9f31-2a7c5d9e0b11',
		},
		invalidInvitation: {
			message: 'The invitation is invalid or has expired.',
			code: 'INVALID_INVITATION',
			id: '9b3e6a2d-1c7f-4d5e-8a90-6e4f2b1c3d22',
		},
		alreadyFollowing: {
			message: 'You are already following that channel.',
			code: 'ALREADY_FOLLOWING',
			id: '7db31665-651e-40c1-8e6e-28e9ad829a2d',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
		invitationCode: { type: 'string', nullable: true, minLength: 1, maxLength: 64 },
	},
	required: ['channelId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.channelsRepository)
		private channelsRepository: ChannelsRepository,
		private channelFollowingService: ChannelFollowingService,
		@Inject(DI.channelFollowingsRepository)
		private channelFollowingsRepository: ChannelFollowingsRepository,
		@Inject(DI.channelInvitationsRepository)
		private channelInvitationsRepository: ChannelInvitationsRepository,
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

			// プライベートチャンネルは、既にフォロー中 (メンバー) でなければ有効な招待リンクが必要
			if (channel.isPrivate && !await this.channelFollowingsRepository.exists({ where: { followerId: me.id, followeeId: channel.id } })) {
				if (ps.invitationCode == null) {
					throw new ApiError(meta.errors.invitationRequired);
				}
				const invitation = await this.channelInvitationsRepository.findOneBy({ channelId: channel.id, code: ps.invitationCode });
				if (invitation == null || (invitation.expiresAt != null && invitation.expiresAt.getTime() <= Date.now())) {
					throw new ApiError(meta.errors.invalidInvitation);
				}
			}

			try {
				await this.channelFollowingService.follow(me, channel);
			} catch (e) {
				if (e instanceof IdentifiableError) {
					if (e.id === '6e335e39-0203-4418-a936-b3f2dc987845') throw new ApiError(meta.errors.alreadyFollowing);
				}
				throw e;
			}
		});
	}
}
