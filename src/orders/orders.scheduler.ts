import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Order, OrderStatus } from './entities/order.entity.js';
import { OrdersService } from './orders.service.js';

@Injectable()
export class OrdersScheduler {
  private readonly logger = new Logger(OrdersScheduler.name);

  constructor(
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,
    private ordersService: OrdersService,
  ) {}

  // Jalan setiap jam (bisa disesuaikan)
  @Cron(CronExpression.EVERY_HOUR)
async autoCancelOverdueOrders() {
    this.logger.log('Menjalankan pengecekan auto-cancel order...');

    const now = new Date();
    const overdueOrders = await this.orderRepo.find({
        where: {
        status: OrderStatus.PAID,
        scheduledDeliveryDate: LessThan(now),
        },
        relations: { items: true },
    });

    if (overdueOrders.length === 0) {
        this.logger.log('Tidak ada order yang perlu dibatalkan.');
        return;
    }

    for (const order of overdueOrders) {
        try {
        await this.ordersService.cancelOrder(order.id, 'Auto-cancel: melewati batas pengiriman');
        this.logger.log(`Order #${order.id} (${order.orderNumber}) dibatalkan otomatis.`);
        } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error(`Gagal membatalkan Order #${order.id}: ${message}`);
        }
    }
    }
}