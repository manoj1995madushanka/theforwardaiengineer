import 'reflect-metadata';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { env } from '../env.js';
import { Post } from '../posts/post.entity.js';
import { Project } from '../projects/project.entity.js';
import { Video } from '../videos/video.entity.js';
import { migrations } from './migrations/index.js';
import { Category } from '../store/category.entity.js';
import { Item } from '../store/item.entity.js';
import { Media } from '../media/media.entity.js';
import { SnakeNaming } from './snake-naming.js';
export const dbOptions = (): DataSourceOptions => ({
  type: 'postgres',
  url: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : false,
  entities: [Category, Item, Media, Post, Project, Video],
  migrations,
  namingStrategy: new SnakeNaming(),
  synchronize: false,
  uuidExtension: 'pgcrypto',
  installExtensions: false,
  extra: { max: 5 },
});
export default new DataSource(dbOptions());
