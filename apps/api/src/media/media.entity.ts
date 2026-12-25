import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
@Entity('media')
export class Media {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'bytea', select: false }) bytes: Buffer;
  @Column({ type: 'bytea', select: false, nullable: true }) small: Buffer | null; // only when the image is wider
  @Column({ type: 'int' }) width: number;
  @Column({ type: 'int' }) height: number;
  @Column({ type: 'text' }) alt: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
