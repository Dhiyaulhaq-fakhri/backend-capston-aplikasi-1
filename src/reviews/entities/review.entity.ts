import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from '../../orders/entities/order.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { FarmerProfile } from '../../users/entities/farmer-profile.entity.js';

@Entity('reviews')
export class Review {
    @PrimaryGeneratedColumn()
    id: number;

    // Relasi ke Order (1 Order hanya boleh punya 1 Review)
    @ManyToOne(() => Order, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'orderId' })
    order: Relation<Order>;

    @Column({ unique: true }) // Mencegah 1 order di-review 2 kali
    orderId: number;

    // Relasi ke Farmer yang dinilai
    @ManyToOne(() => FarmerProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'farmerId' })
    farmer: Relation<FarmerProfile>;

    @Column()
    farmerId: number;

    // Relasi ke User yang memberi review
    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'reviewerId' })
    reviewer: Relation<User>;

    @Column()
    reviewerId: number;

    @Column({ type: 'int' })
    rating: number; // 1 sampai 5

    @Column({ type: 'text', nullable: true })
    comment: string;

    @CreateDateColumn()
    createdAt: Date;
}