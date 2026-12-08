import { 
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn 
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from './order.entity.js';
import { Livestock } from '../../livestock/entities/livestock.entity.js';
import { LivestockShare } from '../../livestock/entities/livestock-share.entity.js';

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<Order>;

  @Column()
  orderId: number;

  @ManyToOne(() => Livestock, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'livestockId' })
  livestock: Relation<Livestock>;

  @Column()
  livestockId: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  price: number; // Snapshot harga saat transaksi

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  subtotal: number; // price * quantity

  // Di dalam class OrderItem, tambahkan di bawah 'livestockId':
  @ManyToOne(() => LivestockShare, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'shareId' })
  share: Relation<LivestockShare>;

  @Column({ nullable: true })
  shareId: number;
}