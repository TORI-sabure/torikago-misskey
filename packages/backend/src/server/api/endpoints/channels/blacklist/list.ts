/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { ChannelsRepository, UsersRepository } from '@/models/_.js';
import { UserEntityService } from '@/core/entities/UserEntityService.js';
import { RoleService } from '@/core/RoleService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,

	kind: 'read:channels',

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {
			users: {
				type: 'array',
				items: {
					type: 'object',
					optional: false, nullable: false,
					ref: 'UserLite',
				},
			},
		},
	},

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

		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		private userEntityService: UserEntityService,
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

			if (channel.blacklistedUserIds.length === 0) return { users: [] };
			const users = await this.usersRepository.findBy({ id: In(channel.blacklistedUserIds) });
			return { users: await this.userEntityService.packMany(users, me) };
		});
	}
}
