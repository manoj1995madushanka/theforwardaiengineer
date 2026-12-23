import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { projectInput, type ProjectInput, slug } from '@portfolio/shared';
import { AdminGuard } from '../auth/admin.guard.js';
import { ProjectsService } from './projects.service.js';

@Controller('api/projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}
  @Get() list() {
    return this.projects.published();
  }
  @Get(':slug') one(@Param('slug', { schema: slug }) s: string) {
    return this.projects.bySlug(s);
  }
}

@Controller('api/admin/projects')
@UseGuards(AdminGuard)
export class AdminProjectsController {
  constructor(private readonly projects: ProjectsService) {}
  @Get() list() {
    return this.projects.list();
  }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.get(id);
  }
  @Post() create(@Body({ schema: projectInput }) input: ProjectInput) {
    return this.projects.create(input);
  }
  @Put(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body({ schema: projectInput }) input: ProjectInput) {
    return this.projects.update(id, input);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.projects.remove(id);
  }
}
