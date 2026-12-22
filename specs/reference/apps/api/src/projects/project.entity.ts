import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Media } from '../media/media.entity.js';
@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text', unique: true }) slug: string;
  @Column({ type: 'text' }) title: string;
  @Column({ type: 'text' }) summary: string;
  @Column({ type: 'text' }) kind: 'work' | 'personal';
  @Column({ type: 'text', nullable: true }) org: string | null;
  @Column({ type: 'text', array: true, default: () => "'{}'" }) stack: string[];
  @Column({ type: 'text', nullable: true }) body: string | null;
  @Column({ type: 'text', nullable: true }) repoUrl: string | null;
  @Column({ type: 'text', nullable: true }) liveUrl: string | null;
  @Column({ type: 'uuid', nullable: true }) imageId: string | null;
  @ManyToOne(() => Media, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'image_id' })
  image: Media | null;
  @Column({ type: 'boolean', default: false }) isFeatured: boolean;
  @Column({ type: 'int', default: 100 }) sortOrder: number;
  @Column({ type: 'text', default: 'draft' }) status: 'draft' | 'published';
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
