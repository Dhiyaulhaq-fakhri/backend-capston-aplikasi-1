import {
  Entity, PrimaryGeneratedColumn, Column,
  ManyToOne, JoinColumn, CreateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum.js';
import { Shipment } from './shipment.entity.js';

@Entity('shipment_trackings')
export class ShipmentTracking {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Shipment, (shipment) => shipment.trackings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'shipmentId' })
  shipment: Relation<Shipment>;

  @Column()
  shipmentId: number;

  @Column({ type: 'enum', enum: ShipmentStatus })
  status: ShipmentStatus;

  @Column({ type: 'varchar', length: 150 })
  location: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'timestamp' })
  eventTime: Date;

  @CreateDateColumn()
  createdAt: Date;
}