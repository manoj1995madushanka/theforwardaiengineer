import { MigrationInterface, QueryRunner } from "typeorm";

export class SmallImages1798129415596 implements MigrationInterface {
    name = 'SmallImages1798129415596'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "media" ADD "small" bytea`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "media" DROP COLUMN "small"`);
    }

}
