/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { PrimaryColumn, Entity, Index, JoinColumn, Column, ManyToOne } from 'typeorm';
import { id } from './util/id.js';
import { MiUser } from './User.js';
import { MiChannel } from './Channel.js';

@Entity('channel_invitation')
@Index(['code'], { unique: true })
export class MiChannelInvitation {
	@PrimaryColumn(id())
	public id: string;

	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone', {
		nullable: true,
		comment: 'The expiration date of the invitation. null means it never expires.',
	})
	public expiresAt: Date | null;

	@Index()
	@Column({
		...id(),
		comment: 'The channel ID.',
	})
	public channelId: MiChannel['id'];

	@ManyToOne(() => MiChannel, {
		onDelete: 'CASCADE',
	})
	@JoinColumn()
	public channel: MiChannel | null;

	@Column({
		...id(),
		comment: 'The user ID who created the invitation.',
	})
	public createdById: MiUser['id'];

	@ManyToOne(() => MiUser, {
		onDelete: 'CASCADE',
	})
	@JoinColumn()
	public createdBy: MiUser | null;

	@Column('varchar', {
		length: 64,
		comment: 'The invitation code.',
	})
	public code: string;
}
