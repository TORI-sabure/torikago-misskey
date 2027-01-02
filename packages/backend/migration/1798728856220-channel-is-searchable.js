/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class ChannelIsSearchable1798728856220 {
    name = 'ChannelIsSearchable1798728856220'

    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "channel" ADD "isSearchable" boolean NOT NULL DEFAULT true`);
    }

    async down(queryRunner) {
        await queryRunner.query(`ALTER TABLE "channel" DROP COLUMN "isSearchable"`);
    }
}
