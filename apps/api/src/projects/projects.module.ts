import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Project } from './project.entity.js';
import { AdminProjectsController, ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([Project])],
  controllers: [ProjectsController, AdminProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
