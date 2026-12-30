import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Livestock } from './livestock.entity.js';

export enum LivestockImageType {
  CATALOG = 'catalog',
  VERIFICATION = 'verification',
}

@Entity('livestock_images')
export class LivestockImage {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    url: string;

    @Column({ default: 0 })
    order: number; // 0 = Foto Utama

    @Column({ type: 'enum', enum: LivestockImageType, default: LivestockImageType.CATALOG })
    type: LivestockImageType;

    @ManyToOne(() => Livestock, (livestock) => livestock.images, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'livestockId' })
    livestock: Relation<Livestock>;

    @Column()
    livestockId: number;

    @CreateDateColumn()
    createdAt: Date;
}