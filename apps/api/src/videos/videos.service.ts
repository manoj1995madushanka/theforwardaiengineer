import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { VideoInput, VideoView } from '@portfolio/shared';
import { Repository } from 'typeorm';
import { CrudService } from '../db/crud.service.js';
import { withPublishDate } from '../db/publish-date.js';
import { Video } from './video.entity.js';

const toView = (v: Video): VideoView => ({
  youtubeId: v.youtubeId,
  title: v.title,
  note: v.note,
  tags: v.tags,
  publishedAt: v.publishedAt!.toISOString(), // publishing always sets it
});

@Injectable()
export class VideosService extends CrudService<Video, VideoInput> {
  constructor(@InjectRepository(Video) repo: Repository<Video>) {
    super(repo);
  }

  override create(input: VideoInput) {
    return super.create(withPublishDate(input));
  }
  override update(id: string, input: VideoInput) {
    return super.update(id, withPublishDate(input));
  }

  async published() {
    const rows = await this.repo.find({
      where: { status: 'published' },
      order: { publishedAt: 'DESC', createdAt: 'DESC' },
    });
    return rows.map(toView);
  }
}
