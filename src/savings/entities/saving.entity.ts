import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { SavingsTransaction } from './savings-transaction.entity.js';

export enum SavingsStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
}

@Entity('savings')
export class Saving {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: Relation<User>;

    @Column()
    userId: number;

    @Column({ type: 'decimal', precision: 12, scale: 2 })
    targetAmount: number;

    @Column({ type: 'date' })
    targetDate: Date;

    @Column({ type: 'enum', enum: SavingsStatus, default: SavingsStatus.ACTIVE })
    status: SavingsStatus;

    @OneToMany(() => SavingsTransaction, (trx) => trx.saving, { cascade: true })
    transactions: SavingsTransaction[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}