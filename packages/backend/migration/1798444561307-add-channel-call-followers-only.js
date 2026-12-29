/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class AddChannelCallFollowersOnly1798444561307 {
    name = 'AddChannelCallFollowersOnly1798444561307'

    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "channel" ADD "callFollowersOnly" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "channel" ADD "callEnabled" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "meta" ADD "channelCallEnabled" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "meta" ADD "channelCallAllowedChannelIds" character varying(1024) array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "meta" ADD "channelCallDeniedChannelIds" character varying(1024) array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "channel" ADD "blacklistedUserIds" character varying(1024) array NOT NULL DEFAULT '{}'`);
    }

    async down(queryRunner) {
        await queryRunner.query(`ALTER TABLE "channel" DROP COLUMN "blacklistedUserIds"`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "channelCallDeniedChannelIds"`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "channelCallAllowedChannelIds"`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "channelCallEnabled"`);
        await queryRunner.query(`ALTER TABLE "channel" DROP COLUMN "callEnabled"`);
        await queryRunner.query(`ALTER TABLE "channel" DROP COLUMN "callFollowersOnly"`);
    }
}
