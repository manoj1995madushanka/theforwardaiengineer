import type { MigrationInterface } from 'typeorm';
import { Init1797990601374 } from './1797990601374-Init.js';
import { SmallImages1798129415596 } from './1798129415596-SmallImages.js';

// Every migration class, oldest first. The data source runs exactly this list.
export const migrations: (new () => MigrationInterface)[] = [Init1797990601374, SmallImages1798129415596];
