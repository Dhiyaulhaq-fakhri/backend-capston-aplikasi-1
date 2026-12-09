import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { InvestmentProject } from './investment-project.entity.js';
import { User } from '../../users/entities/user.entity.js';

export enum InvestmentStatus {
  PENDING = 'pending',   // Belum bayar
  ACTIVE = 'active',     // Uang sudah masuk
  RETURNED = 'returned', // Hasil investasi sudah dibayar
  CANCELLED = 'cancelled',
}

@Entity('investments')
export class Investment {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => InvestmentProject, (project) => project.investments, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'projectId' })
    project: Relation<InvestmentProject>;

    @Column()
    projectId: number;

    @ManyToOne(() => User, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'investorId' })
    investor: Relation<User>;

    @Column()
    investorId: number;

    @Column({ type: 'decimal', precision: 12, scale: 2 })
    amount: number;

    @Column({ type: 'enum', enum: InvestmentStatus, default: InvestmentStatus.PENDING })
    status: InvestmentStatus;

    @CreateDateColumn()
    createdAt: Date;
}