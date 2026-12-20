/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class AddDefaultTimelineBarChannels1797100000000 {
	name = 'AddDefaultTimelineBarChannels1797100000000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "meta" ADD "defaultTimelineBarChannels" jsonb NOT NULL DEFAULT '[]'`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "defaultTimelineBarChannels"`);
	}
}
