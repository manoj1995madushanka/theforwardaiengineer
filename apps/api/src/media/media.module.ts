import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaController } from './media.controller.js';
import { Media } from './media.entity.js';

@Module({ imports: [TypeOrmModule.forFeature([Media])], controllers: [MediaController] })
export class MediaModule {}
