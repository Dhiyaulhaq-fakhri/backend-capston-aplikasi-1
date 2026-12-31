import { Module } from '@nestjs/common';
import { ShipmentsController } from './shipments.controller.js';
import { ShipmentsService } from './shipments.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShipmentTracking } from './entities/shipment-tracking.entity.js';
import { Shipment } from './entities/shipment.entity.js';
import { Order } from '../orders/entities/order.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Shipment, ShipmentTracking, Order])],
  controllers: [ShipmentsController],
  providers: [ShipmentsService]
})
export class ShipmentsModule {}
