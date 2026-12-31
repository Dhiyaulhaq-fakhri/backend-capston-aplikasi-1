import {
  Entity, PrimaryGeneratedColumn, Column,
  OneToOne, OneToMany, JoinColumn,
  CreateDateColumn, UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { Order } from '../../orders/entities/order.entity.js';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum.js';
import { ShipmentTracking } from './shipment-tracking.entity.js';

@Entity('shipments')
export class Shipment {
  @PrimaryGeneratedColumn()
  id: number;

  @OneToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<Order>;

  @Column({ unique: true })
  orderId: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  courier: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true, unique: true })
  trackingNumber: string | null;

  @Column({ type: 'enum', enum: ShipmentStatus, default: ShipmentStatus.PENDING })
  status: ShipmentStatus;

  @Column({ type: 'timestamp', nullable: true })
  estimatedArrival: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  shippedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  deliveredAt: Date | null;

  @OneToMany(() => ShipmentTracking, (tracking) => tracking.shipment, { cascade: true })
  trackings: ShipmentTracking[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}