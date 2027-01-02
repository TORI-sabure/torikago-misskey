/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { PrimaryColumn, Entity, Index, JoinColumn, Column, ManyToOne } from 'typeorm';
import { id } from './util/id.js';
import { MiUser } from './User.js';
import { MiDriveFile } from './DriveFile.js';

@Entity('channel')
export class MiChannel {
	@PrimaryColumn(id())
	public id: string;

	@Index()
	@Column('timestamp with time zone', {
		nullable: true,
	})
	public lastNotedAt: Date | null;

	@Index()
	@Column({
		...id(),
		nullable: true,
		comment: 'The owner ID.',
	})
	public userId: MiUser['id'] | null;

	@ManyToOne(() => MiUser, {
		onDelete: 'SET NULL',
	})
	@JoinColumn()
	public user: MiUser | null;

	@Column('varchar', {
		length: 128,
		comment: 'The name of the Channel.',
	})
	public name: string;

	@Column('varchar', {
		length: 2048, nullable: true,
		comment: 'The description of the Channel.',
	})
	public description: string | null;

	@Column({
		...id(),
		nullable: true,
		comment: 'The ID of banner Channel.',
	})
	public bannerId: MiDriveFile['id'] | null;

	@ManyToOne(() => MiDriveFile, {
		onDelete: 'SET NULL',
	})
	@JoinColumn()
	public banner: MiDriveFile | null;

	@Column('varchar', {
		array: true, length: 128, default: '{}',
	})
	public pinnedNoteIds: string[];

	@Column('varchar', {
		length: 16,
		default: '#86b300',
	})
	public color: string;

	@Index()
	@Column('boolean', {
		default: false,
	})
	public isArchived: boolean;

	@Index()
	@Column('integer', {
		default: 0,
		comment: 'The count of notes.',
	})
	public notesCount: number;

	@Index()
	@Column('integer', {
		default: 0,
		comment: 'The count of users.',
	})
	public usersCount: number;

	@Column('boolean', {
		default: false,
	})
	public isSensitive: boolean;

	@Column('boolean', {
		default: true,
	})
	public allowRenoteToExternal: boolean;

	/** 通話に参加できるのをフォロー中 (メンバー) のユーザーに限るか */
	@Column('boolean', {
		default: true,
	})
	public callFollowersOnly: boolean;

	/** チャンネル管理者がチャンネル内通話を利用するか (サーバー全体の設定とは AND で判定) */
	@Column('boolean', {
		default: true,
	})
	public callEnabled: boolean;

	/** フォローに管理者の承認が必要か (フォローはリクエストになる) */
	@Column('boolean', {
		default: false,
	})
	public followApprovalRequired: boolean;

	/** ノートをチャンネルをフォロー中のユーザーのみに表示するか */
	@Column('boolean', {
		default: false,
	})
	public notesFollowersOnly: boolean;

	/** 検索とトレンドにチャンネルを載せるか (オフでもチャンネルへの直接のアクセスは可能) */
	@Column('boolean', {
		default: true,
	})
	public isSearchable: boolean;

	/** チャンネルからブロックされたユーザー (チャンネルを閲覧・投稿・参加できない) */
	@Column('varchar', {
		length: 1024, array: true, default: '{}',
	})
	public blacklistedUserIds: string[];
}
