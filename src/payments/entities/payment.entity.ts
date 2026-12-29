import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from '../../orders/entities/order.entity.js';

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
  REFUND_PENDING = 'refund_pending', // <-- Tambahkan ini
  REFUNDED = 'refunded',             // <-- Opsional
}

@Entity('payments')
export class Payment {
    @PrimaryGeneratedColumn()
    id: number;

    @OneToOne(() => Order, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'orderId' })
    order: Relation<Order>;

    @Column({ unique: true })
    orderId: number;

    @Column({ nullable: true })
    snapToken: string;

    @Column({ nullable: true })
    redirectUrl: string;

    @Column({ nullable: true })
    transactionId: string; // ID transaksi dari Midtrans

    @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
    status: PaymentStatus;

    @Column({ nullable: true })
    paymentType: string; // misal: "bank_transfer", "credit_card"

    @Column({ type: 'decimal', precision: 12, scale: 2 })
    grossAmount: number;

    @Column({ nullable: true })
    paidAt: Date;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}