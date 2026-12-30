/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class PrivateChannel1798626706960 {
    name = 'PrivateChannel1798626706960'

    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "channel" ADD "isPrivate" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`CREATE TABLE "channel_invitation" ("id" character varying(32) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE, "channelId" character varying(32) NOT NULL, "createdById" character varying(32) NOT NULL, "code" character varying(64) NOT NULL, CONSTRAINT "PK_222ad878245e3fdca1e14e52a12" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_bbca535d7cfc7b4500cf085306" ON "channel_invitation" ("channelId") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_08fde64d51952019a1b11ca2d5" ON "channel_invitation" ("code") `);
        await queryRunner.query(`ALTER TABLE "channel_invitation" ADD CONSTRAINT "FK_bbca535d7cfc7b4500cf0853063" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "channel_invitation" ADD CONSTRAINT "FK_52e95c959b3fe9d22e62eeed1f8" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."expiresAt" IS 'The expiration date of the invitation. null means it never expires.'`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."channelId" IS 'The channel ID.'`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."createdById" IS 'The user ID who created the invitation.'`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."code" IS 'The invitation code.'`);
    }

    async down(queryRunner) {
        await queryRunner.query(`ALTER TABLE "channel_invitation" DROP CONSTRAINT "FK_52e95c959b3fe9d22e62eeed1f8"`);
        await queryRunner.query(`ALTER TABLE "channel_invitation" DROP CONSTRAINT "FK_bbca535d7cfc7b4500cf0853063"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_08fde64d51952019a1b11ca2d5"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_bbca535d7cfc7b4500cf085306"`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."expiresAt" IS NULL`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."channelId" IS NULL`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."createdById" IS NULL`);
        await queryRunner.query(`COMMENT ON COLUMN "channel_invitation"."code" IS NULL`);
        await queryRunner.query(`DROP TABLE "channel_invitation"`);
        await queryRunner.query(`ALTER TABLE "channel" DROP COLUMN "isPrivate"`);
    }
}
