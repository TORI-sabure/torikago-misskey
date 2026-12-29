/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { ChannelCallService } from '@/core/ChannelCallService.js';
import { GlobalEventService } from '@/core/GlobalEventService.js';

export const meta = {
	tags: ['admin'],

	requireCredential: true,
	requireAdmin: true,
	kind: 'write:admin:end-all-channel-calls',

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {},
} as const;

// eslint-disable-next-line import/no-default-export
@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> {
	constructor(
		private channelCallService: ChannelCallService,
		private globalEventService: GlobalEventService,
	) {
		super(meta, paramDef, async () => {
			// サーバー内で行われているすべての通話を終了し、参加者全員に通知する
			const ended = await this.channelCallService.endAll();
			for (const { channelId, userIds } of ended) {
				for (const userId of userIds) {
					this.globalEventService.publishMainStream(userId, 'channelCallEnded', { channelId });
				}
			}
		});
	}
}
