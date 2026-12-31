import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Shipment } from './entities/shipment.entity.js';
import { ShipmentTracking } from './entities/shipment-tracking.entity.js';
import { Order, OrderStatus } from '../orders/entities/order.entity.js';
import { CreateShipmentDto } from './dto/create-shipment.dto.js';
import { CreateTrackingDto } from './dto/create-tracking.dto.js';
import { ShipmentStatus } from '../common/enums/shipment-status.enum.js';

@Injectable()
export class ShipmentsService {
  constructor(
    @InjectRepository(Shipment)
    private shipmentRepo: Repository<Shipment>,
    @InjectRepository(ShipmentTracking)
    private trackingRepo: Repository<ShipmentTracking>,
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,
  ) {}

  async create(dto: CreateShipmentDto) {
    const order = await this.orderRepo.findOneBy({ id: dto.orderId });
    if (!order) throw new NotFoundException('Order tidak ditemukan');
    if (order.status !== OrderStatus.PAID) {
      throw new BadRequestException('Shipment hanya bisa dibuat untuk order yang sudah dibayar');
    }

    const existing = await this.shipmentRepo.findOneBy({ orderId: dto.orderId });
    if (existing) throw new BadRequestException('Shipment untuk order ini sudah ada');

    const shipment = this.shipmentRepo.create({
      orderId: dto.orderId,
      courier: dto.courier ?? null,
      trackingNumber: dto.trackingNumber ?? null,
      estimatedArrival: dto.estimatedArrival ? new Date(dto.estimatedArrival) : null,
      status: ShipmentStatus.PENDING,
    });
    const saved = await this.shipmentRepo.save(shipment);

    // Sinkronkan status Order menjadi SHIPPED
    order.status = OrderStatus.SHIPPED;
    await this.orderRepo.save(order);

    return saved;
  }

  async addTracking(shipmentId: number, dto: CreateTrackingDto) {
    const shipment = await this.shipmentRepo.findOneBy({ id: shipmentId });
    if (!shipment) throw new NotFoundException('Shipment tidak ditemukan');

    const tracking = this.trackingRepo.create({
      shipmentId,
      status: dto.status,
      location: dto.location,
      description: dto.description,
      eventTime: dto.eventTime ? new Date(dto.eventTime) : new Date(),
    });
    await this.trackingRepo.save(tracking);

    // Update status utama shipment
    shipment.status = dto.status;
    if (dto.status === ShipmentStatus.PICKED_UP && !shipment.shippedAt) {
      shipment.shippedAt = new Date();
    }
    if (dto.status === ShipmentStatus.DELIVERED) {
      shipment.deliveredAt = new Date();
    }
    await this.shipmentRepo.save(shipment);

    return tracking;
  }

  async findByOrder(orderId: number, userId: number) {
    const order = await this.orderRepo.findOneBy({ id: orderId });
    if (!order) throw new NotFoundException('Order tidak ditemukan');
    if (order.buyerId !== userId) {
      throw new BadRequestException('Kamu tidak berhak melihat shipment ini');
    }

    return this.shipmentRepo.findOne({
      where: { orderId },
      relations: { trackings: true },
      order: { trackings: { eventTime: 'DESC' } },
    });
  }

  async findAllForAdmin() {
    return this.shipmentRepo.find({
      relations: { order: { buyer: true }, trackings: true },
      order: { createdAt: 'DESC' },
    });
  }
}