import { 
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, 
  JoinColumn, CreateDateColumn, UpdateDateColumn 
} from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { OrderItem } from './order-item.entity.js';

export enum OrderStatus {
  PENDING = 'pending',
  PAID = 'paid',
  PROCESSING = 'processing',
  SHIPPED = 'shipped',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired'
}

export enum OrderType {
  SALE = 'sale',
  DONATION = "donation", // Untuk saat ini fokus ke jual-beli dulu
  // INVESTMENT = 'investment', (Nanti)
  // DONATION = 'donation', (Nanti)
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  orderNumber: string; // Contoh: INV-20261127-0001

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'buyerId' })
  buyer: Relation<User>;

  @Column()
  buyerId: number;

  @Column({ type: 'enum', enum: OrderType, default: OrderType.SALE })
  orderType: OrderType;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  totalAmount: number;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Column({ type: 'text', nullable: true })
  shippingAddress: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column({ type: 'text', nullable: true })
  recipientName: string; // Nama penerima manfaat (misal: Masjid Al-Ikhlas)

  @Column({ type: 'text', nullable: true })
  recipientAddress: string; // Alamat pengiriman hewan donasi

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true})
  expiresAt: Date | null;
}