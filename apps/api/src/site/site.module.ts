import { Module } from '@nestjs/common';
import { StoreModule } from '../store/store.module.js';
import { HeadService } from './head.service.js';
import { SiteController } from './site.controller.js';
import { SiteService } from './site.service.js';

@Module({ imports: [StoreModule], controllers: [SiteController], providers: [SiteService, HeadService] })
export class SiteModule {}
