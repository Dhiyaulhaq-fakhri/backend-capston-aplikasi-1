import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Livestock } from './livestock.entity.js';
import { User } from '../../users/entities/user.entity.js';

export enum ShareStatus {
    AVAILABLE = 'available',
    RESERVED = 'reserved',
    SOLD = 'sold',
}

@Entity('livestock_shares')
export class LivestockShare {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Livestock, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'livestockId' })
    livestock: Relation<Livestock>;

    @Column()
    livestockId: number;

    @Column({ type: 'int' })
    shareNumber: number; // Nomor saham (1, 2, 3... 7)

    @Column({ type: 'decimal', precision: 12, scale: 2 })
    price: number; // Harga per saham

    @Column({ type: 'enum', enum: ShareStatus, default: ShareStatus.AVAILABLE })
    status: ShareStatus;

    // Siapa yang membeli saham ini (boleh kosong jika belum ada)
    @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'buyerId' })
    buyer: Relation<User> | null;

    @Column({ type: 'int', nullable: true })
    buyerId: number | null;

    @CreateDateColumn()
    createdAt: Date;
}