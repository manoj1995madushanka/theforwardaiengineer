import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Media } from '../media/media.entity.js';
import { Category } from './category.entity.js';
@Entity('items')
export class Item {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text', unique: true }) slug: string;
  @Column({ type: 'text' }) name: string;
  @Column({ type: 'text' }) summary: string;
  @Index() @Column({ type: 'uuid' }) categoryId: string;
  @ManyToOne(() => Category, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'category_id' }) category: Category;
  @Column({ type: 'text' }) url: string;
  @Column({ type: 'text', default: 'recommended' }) relation: 'recommended' | 'built';
  @Column({ type: 'boolean', default: false }) isAffiliate: boolean;
  @Column({ type: 'text', nullable: true }) priceLabel: string | null;
  @Column({ type: 'text', nullable: true }) snippet: string | null;
  @Column({ type: 'text', nullable: true }) why: string | null;
  @Column({ type: 'uuid', nullable: true }) imageId: string | null;
  @ManyToOne(() => Media, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'image_id' })
  image: Media | null;
  @Column({ type: 'text', array: true, default: () => "'{}'" }) tags: string[];
  @Column({ type: 'boolean', default: false }) isFeatured: boolean;
  @Column({ type: 'int', default: 100 }) sortOrder: number;
  @Column({ type: 'text', default: 'draft' }) status: 'draft' | 'published';
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
