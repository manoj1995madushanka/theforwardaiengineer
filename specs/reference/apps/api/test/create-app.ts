import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { env } from '../src/env.js';
import { setup } from '../src/setup.js';
export async function createApp() {
  env.ADMIN_PASSWORD_HASH = await hashPassword('pw');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = setup(moduleRef.createNestApplication<NestExpressApplication>());
  await app.init();
  const db = app.get(DataSource);
  await db.runMigrations();
  await db.query(`truncate ${db.entityMetadatas.map((e) => `"${e.tableName}"`).join(', ')}`);
  return { app, moduleRef, db };
}
