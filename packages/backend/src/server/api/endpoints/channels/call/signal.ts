/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import ms from 'ms';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { ChannelCallService } from '@/core/ChannelCallService.js';
import { GlobalEventService } from '@/core/GlobalEventService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['channels'],

	requireCredential: true,
	prohibitMoved: true,
	kind: 'write:channels',

	// ICE candidate は短時間に多数送られるため、ハートビートより桁違いに多く許可する
	limit: {
		duration: ms('1minute'),
		max: 1000,
	},

	res: {
		type: 'object',
		optional: false, nullable: false,
		properties: {},
	},

	errors: {
		notInCall: {
			message: 'You are not in the call.',
			code: 'NOT_IN_CALL',
			id: 'a5d1b6d5-0c7f-4b6e-8f8d-7a2c3e9b1f65',
		},

		peerNotInCall: {
			message: 'The peer is not in the call.',
			code: 'PEER_NOT_IN_CALL',
			id: 'b6e2c7e6-1d8a-4c7f-9a9e-8b3d4f0c2a76',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		channelId: { type: 'string', format: 'misskey:id' },
		toUserId: { type: 'string', format: 'misskey:id' },
		description: {
			type: 'object',
			nullable: true,
			properties: {
				type: { type: 'string' },
				sdp: { type: 'string', nullable: true },
			},
			required: ['type'],
		},
		candidate: {
			type: 'object',
			nullable: true,
			properties: {
				candidate: { type: 'string' },
				sdpMid: { type: 'string', nullable: true },
				sdpMLineIndex: { type: 'number', nullable: true },
			},
			required: ['candidate'],
		},
	},
	required: ['channelId', 'toUserId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		private channelCallService: ChannelCallService,
		private globalEventService: GlobalEventService,
	) {
		super(meta, paramDef, async (ps, me) => {
			if (ps.toUserId === me.id) {
				throw new ApiError(meta.errors.peerNotInCall);
			}

			// 通話に参加しているもの同士のあいだでのみシグナルを中継する
			const participants = await this.channelCallService.listActive(ps.channelId);
			if (!participants.includes(me.id)) {
				throw new ApiError(meta.errors.notInCall);
			}
			if (!participants.includes(ps.toUserId)) {
				throw new ApiError(meta.errors.peerNotInCall);
			}

			this.globalEventService.publishMainStream(ps.toUserId, 'channelCallSignal', {
				channelId: ps.channelId,
				fromUserId: me.id,
				description: ps.description ?? null,
				candidate: ps.candidate
					? { candidate: ps.candidate.candidate, sdpMid: ps.candidate.sdpMid ?? null, sdpMLineIndex: ps.candidate.sdpMLineIndex ?? null }
					: null,
			});

			return {};
		});
	}
}
