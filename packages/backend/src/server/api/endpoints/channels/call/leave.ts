/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { ChannelCallService } from '@/core/ChannelCallService.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,
	prohibitMoved: true,
	kind: 'write:channels',

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {},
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
		private channelCallService: ChannelCallService,
	) {
		super(meta, paramDef, async (ps, me) => {
			await this.channelCallService.leave(ps.channelId, me.id);
			return {};
		});
	}
}
