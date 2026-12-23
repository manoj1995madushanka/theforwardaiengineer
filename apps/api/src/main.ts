import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setup } from './setup.js';
import { env } from './env.js';
const app = setup(await NestFactory.create<NestExpressApplication>(AppModule));
await app.listen(env.PORT);
