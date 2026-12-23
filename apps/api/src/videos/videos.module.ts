import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Video } from './video.entity.js';
import { AdminVideosController, VideosController } from './videos.controller.js';
import { VideosService } from './videos.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([Video])],
  controllers: [VideosController, AdminVideosController],
  providers: [VideosService],
  exports: [VideosService],
})
export class VideosModule {}
