import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { OrdersController } from './orders.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Livestock } from '../livestock/entities/livestock.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Order } from './entities/order.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { LivestockShare } from '../livestock/entities/livestock-share.entity.js';
import { IslamicEvent } from '../islamicsevents/entities/islamicevent.entity.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { Shipment } from '../shipments/entities/shipment.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      Livestock,
      FarmerProfile,
      LivestockShare,
      IslamicEvent,
      Payment,
      Shipment
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}