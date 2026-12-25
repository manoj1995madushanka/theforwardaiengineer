import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UnprocessableEntityException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InjectRepository } from '@nestjs/typeorm';
import { type ImageView, mediaInput, type MediaInput } from '@portfolio/shared';
import type { Response } from 'express';
import sharp, { type OutputInfo } from 'sharp';
import { Repository } from 'typeorm';
import { AdminGuard } from '../auth/admin.guard.js';
import { Media } from './media.entity.js';

/** G6: the width of the copy for phones and store cards. The web app's Photo component uses the same number. */
const SMALL = 800;

@Controller()
export class MediaController {
  constructor(@InjectRepository(Media) private readonly media: Repository<Media>) {}

  @Post('api/admin/media')
  @UseGuards(AdminGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body({ schema: mediaInput }) { alt }: MediaInput,
  ): Promise<ImageView & { id: string }> {
    if (!file) throw new BadRequestException('file: Choose an image');
    let out: { data: Buffer; info: OutputInfo };
    let small: Buffer | null = null;
    try {
      out = await sharp(file.buffer, { limitInputPixels: 40_000_000 })
        .rotate() // apply the phone's orientation, then drop the metadata (location included)
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
      if (out.info.width > SMALL)
        small = await sharp(file.buffer).rotate().resize({ width: SMALL }).webp({ quality: 80 }).toBuffer();
    } catch {
      throw new UnprocessableEntityException('file: Not a readable image');
    }
    await this.removeUnused();
    const { id, width, height } = await this.media.save(
      this.media.create({ bytes: out.data, small, width: out.info.width, height: out.info.height, alt }),
    );
    return { id, url: `/media/${id}`, width, height, alt };
  }

  @Get('media/:id')
  async get(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const found = await this.media.findOne({ where: { id }, select: { id: true, bytes: true } });
    if (!found) throw new NotFoundException();
    this.send(res, found.bytes);
  }

  /** G6: at most 800 px wide. An image that never was wider has no copy, so it is sent as it is. */
  @Get('media/:id/small')
  async getSmall(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const found = await this.media.findOne({ where: { id }, select: { id: true, small: true } });
    if (!found) throw new NotFoundException();
    if (!found.small) return this.get(id, res);
    this.send(res, found.small);
  }

  private send(res: Response, bytes: Buffer) {
    res
      .set({
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable', // an id never gets new bytes
        'Cross-Origin-Resource-Policy': 'cross-origin', // RSS readers show images from other sites
      })
      .send(bytes);
  }

  /** The only place images are deleted: a day after nothing uses them, as a cover or inside Markdown. */
  private removeUnused() {
    return this.media.query(`
      delete from media m
      where created_at < now() - interval '1 day'
        and not exists (select 1 from items where image_id = m.id or why like '%' || m.id || '%')
        and not exists (select 1 from projects where image_id = m.id or body like '%' || m.id || '%')
        and not exists (select 1 from posts where image_id = m.id or body like '%' || m.id || '%')`);
  }
}
