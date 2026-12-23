import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { videoInput, type VideoInput, videoLookupInput, youtubeIdFromUrl } from '@portfolio/shared';
import { AdminGuard } from '../auth/admin.guard.js';
import { VideosService } from './videos.service.js';
import { lookUpVideo } from './youtube.js';

@Controller('api/videos')
export class VideosController {
  constructor(private readonly videos: VideosService) {}
  @Get() list() {
    return this.videos.published();
  }
}

@Controller('api/admin/videos')
@UseGuards(AdminGuard)
export class AdminVideosController {
  constructor(private readonly videos: VideosService) {}
  @Get() list() {
    return this.videos.list();
  }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.videos.get(id);
  }
  @Post() create(@Body({ schema: videoInput }) input: VideoInput) {
    return this.videos.create(input);
  }
  @Post('lookup') @HttpCode(200) lookup(@Body({ schema: videoLookupInput }) { url }: { url: string }) {
    return lookUpVideo(youtubeIdFromUrl(url)!); // the schema has checked that there is an id
  }
  @Put(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body({ schema: videoInput }) input: VideoInput) {
    return this.videos.update(id, input);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.videos.remove(id);
  }
}
