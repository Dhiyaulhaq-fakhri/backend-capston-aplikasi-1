import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Saving } from './saving.entity.js';

export enum TransactionType {
  DEPOSIT = 'deposit',
  WITHDRAWAL = 'withdrawal',
}

@Entity('savings_transactions')
export class SavingsTransaction {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Saving, (saving) => saving.transactions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'savingId' })
    saving: Relation<Saving>;

    @Column()
    savingId: number;

    @Column({ type: 'enum', enum: TransactionType })
    type: TransactionType;

    @Column({ type: 'decimal', precision: 12, scale: 2 })
    amount: number;

    @Column({ type: 'text', nullable: true })
    note: string;

    @Column({ type: 'timestamp' })
    transactionDate: Date;

    @CreateDateColumn()
    createdAt: Date;
}