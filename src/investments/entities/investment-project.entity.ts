import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { FarmerProfile } from '../../users/entities/farmer-profile.entity.js';
import { Investment } from './investment.entity.js';

export enum ProjectStatus {
  FUNDING = 'funding',     // Sedang mencari modal
  ACTIVE = 'active',       // Modal terkumpul, proyek berjalan
  COMPLETED = 'completed', // Proyek selesai, keuntungan dibagikan
  FAILED = 'failed',       // Gagal (target tidak tercapai)
}

@Entity('investment_projects')
export class InvestmentProject {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => FarmerProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'farmerId' })
    farmer: Relation<FarmerProfile>;

    @Column()
    farmerId: number;

    @Column({ length: 150 })
    title: string;

    @Column({ type: 'text', nullable: true })
    description: string;

    @Column({ type: 'decimal', precision: 12, scale: 2 })
    targetCapital: number;

    @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
    collectedCapital: number;

    @Column({ type: 'decimal', precision: 5, scale: 2 })
    profitSharePercent: number; // Contoh: 10.00 (artinya 10%)

    @Column({ type: 'int' })
    durationMonths: number;

    @Column({ type: 'enum', enum: ProjectStatus, default: ProjectStatus.FUNDING })
    status: ProjectStatus;

    @OneToMany(() => Investment, (investment) => investment.project)
    investments: Investment[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}