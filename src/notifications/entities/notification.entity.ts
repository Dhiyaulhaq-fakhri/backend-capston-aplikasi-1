import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export enum NotificationStatus {
    PENDING = 'pending',
    UNREAD = 'unread',
    READ = 'read',
}

@Entity('notifications')
export class Notification {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;

    @Column()
    userId: number;

    @Column({ type: 'varchar', length: 150 })
    title: string;

    @Column({ type: 'text' })
    message: string;

    // Tanggal kalender yang dipilih pengguna.
    @Column({ type: 'date', nullable: true })
    referenceDate: string | null;

    // Waktu pengingat harus diaktifkan.
    @Column({ type: 'timestamptz', nullable: true })
    scheduledAt: Date | null;

    @Column({
        type: 'enum',
        enum: NotificationStatus,
        default: NotificationStatus.UNREAD,
    })
    status: NotificationStatus;

    @Column({ type: 'timestamptz', nullable: true })
    deliveredAt: Date | null;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}