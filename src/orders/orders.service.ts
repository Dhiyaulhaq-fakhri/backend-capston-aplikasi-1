import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
  HttpException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { Order, OrderStatus, OrderType } from './entities/order.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';

import {
  Livestock,
  LivestockStatus,
} from '../livestock/entities/livestock.entity.js';

import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';

import {
  LivestockShare,
  ShareStatus,
} from '../livestock/entities/livestock-share.entity.js';

import { IslamicEvent } from '../islamicsevents/entities/islamicevent.entity.js';
import { calculateScheduledDeliveryDate } from '../common/helpers/delivery-date.helper.js';
import { Payment, PaymentStatus } from '../payments/entities/payment.entity.js';
import { ShipmentStatus } from '../common/enums/shipment-status.enum.js';
import { Shipment } from '../shipments/entities/shipment.entity.js';

export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepo: Repository<OrderItem>,

    @InjectRepository(Livestock)
    private readonly livestockRepo: Repository<Livestock>,

    @InjectRepository(FarmerProfile)
    private readonly farmerRepo: Repository<FarmerProfile>,

    private readonly dataSource: DataSource,

    @InjectRepository(LivestockShare)
    private readonly shareRepo: Repository<LivestockShare>,

    @InjectRepository(IslamicEvent)
    private islamicEventRepo: Repository<IslamicEvent>,

    @InjectRepository(Payment)
    private paymentRepo: Repository<Payment>,
  ) {}

  // =========================================================
  // MEMBUAT ORDER + RESERVASI 1 JAM
  // =========================================================

  private generateDeliveryCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async create(buyerId: number, dto: CreateOrderDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Item pesanan tidak boleh kosong');
    }

    if (
      dto.orderType === OrderType.DONATION &&
      (!dto.recipientName || !dto.recipientAddress)
    ) {
      throw new BadRequestException(
        'Nama dan alamat penerima donasi wajib diisi',
      );
    }

    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let totalAmount = 0;
      const orderItemsData: Partial<OrderItem>[] = [];

      // Waktu kedaluwarsa dihitung dari waktu server.
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);

      for (const item of dto.items) {
        // -----------------------------------------------------
        // PEMBELIAN SAHAM / PATUNGAN
        // -----------------------------------------------------

        if (item.shareId) {
          const share = await queryRunner.manager.findOne(LivestockShare, {
            where: { id: item.shareId },
            lock: { mode: 'pessimistic_write' },
          });

          if (!share) {
            throw new NotFoundException(
              `Saham #${item.shareId} tidak ditemukan`,
            );
          }

          if (share.status !== ShareStatus.AVAILABLE) {
            throw new BadRequestException(
              `Saham nomor ${share.shareNumber} sudah dipesan`,
            );
          }

          const subtotal = Number(share.price);
          totalAmount += subtotal;

          orderItemsData.push({
            livestockId: share.livestockId,
            shareId: share.id,
            price: share.price,
            quantity: 1,
            subtotal,
          });

          // Tahan saham, belum dianggap terjual.
          share.status = ShareStatus.RESERVED;
          share.buyerId = buyerId;

          await queryRunner.manager.save(LivestockShare, share);

          await this.refreshLivestockStatus(
            queryRunner.manager,
            share.livestockId,
          );

          // -----------------------------------------------------
          // PEMBELIAN HEWAN UTUH
          // -----------------------------------------------------
        } else if (item.livestockId) {
          const quantity = Number(item.quantity);

          if (!Number.isInteger(quantity) || quantity < 1) {
            throw new BadRequestException('Jumlah pembelian tidak valid');
          }

          const livestock = await queryRunner.manager.findOne(Livestock, {
            where: { id: item.livestockId },
            lock: { mode: 'pessimistic_write' },
          });

          if (!livestock) {
            throw new NotFoundException(
              `Ternak #${item.livestockId} tidak ditemukan`,
            );
          }

          const availableStock =
            Number(livestock.stock) - Number(livestock.reservedStock);

          if (
            livestock.status === LivestockStatus.INACTIVE ||
            availableStock < quantity
          ) {
            throw new BadRequestException(
              `Stok ${livestock.title} tidak mencukupi`,
            );
          }

          const subtotal = Number(livestock.price) * quantity;
          totalAmount += subtotal;

          orderItemsData.push({
            livestockId: livestock.id,
            price: livestock.price,
            quantity,
            subtotal,
          });

          // Tahan stok, jangan kurangi stok fisik.
          livestock.reservedStock = Number(livestock.reservedStock) + quantity;

          await queryRunner.manager.save(Livestock, livestock);

          await this.refreshLivestockStatus(queryRunner.manager, livestock.id);
        } else {
          throw new BadRequestException(
            'Item harus memiliki livestockId atau shareId',
          );
        }
      }

      // Hitung scheduledDeliveryDate
      const orderDate = new Date();
      const year = orderDate.getFullYear();

      const idulAdha = await this.islamicEventRepo.findOne({
        where: { eventName: 'Idul Adha', year },
      });

      const scheduledDeliveryDate = calculateScheduledDeliveryDate(orderDate, {
        defaultDays: 10,
        idulAdhaCutoffDays: 3,
        idulAdhaDate: idulAdha?.gregorianDate ? new Date(idulAdha.gregorianDate) : null,
      });

      // -------------------------------------------------------
      // SIMPAN ORDER
      // -------------------------------------------------------

      const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
      const randomStr = Math.floor(1000 + Math.random() * 9000);

      const orderNumber = `INV-${dateStr}-${randomStr}`;

      const order = queryRunner.manager.create(Order, {
        orderNumber,
        buyerId,
        orderType: dto.orderType || OrderType.SALE,
        totalAmount,
        status: OrderStatus.PENDING,
        shippingAddress: dto.shippingAddress,
        notes: dto.notes,
        recipientName: dto.recipientName,
        recipientAddress: dto.recipientAddress,
        expiresAt,
        scheduledDeliveryDate,
        autoCancelledAt: null,
        deliveryCode: this.generateDeliveryCode(), // <-- tambahkan ini
      });

      const savedOrder = await queryRunner.manager.save(Order, order);

      const orderItems = orderItemsData.map((item) =>
        queryRunner.manager.create(OrderItem, {
          ...item,
          orderId: savedOrder.id,
        }),
      );

      await queryRunner.manager.save(OrderItem, orderItems);

      await queryRunner.commitTransaction();

      return this.orderRepo.findOne({
        where: { id: savedOrder.id },
        relations: {
          items: { livestock: true },
          buyer: true,
        },
      });
    } catch (error) {
      await queryRunner.rollbackTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error('Gagal membuat pesanan', error);

      throw new BadRequestException('Gagal membuat pesanan, silakan coba lagi');
    } finally {
      await queryRunner.release();
    }
  }

  // =========================================================
  // PERBARUI STATUS TERNAK BERDASARKAN STOK DAN SAHAM
  // =========================================================

  private async refreshLivestockStatus(
    manager: EntityManager,
    livestockId: number,
  ) {
    const livestock = await manager.findOne(Livestock, {
      where: { id: livestockId },
    });

    if (!livestock) return;

    // Untuk ternak yang memiliki saham.
    if (livestock.isShareable) {
      const availableShares = await manager.count(LivestockShare, {
        where: {
          livestockId,
          status: ShareStatus.AVAILABLE,
        },
      });

      const reservedShares = await manager.count(LivestockShare, {
        where: {
          livestockId,
          status: ShareStatus.RESERVED,
        },
      });

      if (availableShares > 0) {
        livestock.status = LivestockStatus.AVAILABLE;
      } else if (reservedShares > 0) {
        livestock.status = LivestockStatus.RESERVED;
      } else {
        livestock.status = LivestockStatus.SOLD;
      }

      await manager.save(Livestock, livestock);
      return;
    }

    // Untuk pembelian hewan utuh.
    const availableStock =
      Number(livestock.stock) - Number(livestock.reservedStock);

    if (availableStock > 0) {
      livestock.status = LivestockStatus.AVAILABLE;
    } else if (Number(livestock.reservedStock) > 0) {
      livestock.status = LivestockStatus.RESERVED;
    } else {
      livestock.status = LivestockStatus.SOLD;
    }

    await manager.save(Livestock, livestock);
  }

  // =========================================================
  // OTOMATIS EXPIRED SETIAP MENIT
  // =========================================================

  @Cron(CronExpression.EVERY_MINUTE)
  async expirePendingOrders() {
    const now = new Date();

    const expiredOrders = await this.orderRepo
      .createQueryBuilder('order')
      .select(['order.id'])
      .where('order.status = :status', {
        status: OrderStatus.PENDING,
      })
      .andWhere('order.expiresAt IS NOT NULL')
      .andWhere('order.expiresAt <= :now', { now })
      .getMany();

    for (const expiredOrder of expiredOrders) {
      await this.expireSingleOrder(expiredOrder.id);
    }
  }

  private async expireSingleOrder(orderId: number) {
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(Order, {
        where: { id: orderId },
        relations: { items: true },
        lock: { mode: 'pessimistic_write' },
      });

      // Cek ulang karena mungkin sudah dibayar atau dibatalkan.
      if (
        !order ||
        order.status !== OrderStatus.PENDING ||
        !order.expiresAt ||
        order.expiresAt.getTime() > Date.now()
      ) {
        await queryRunner.commitTransaction();
        return;
      }

      for (const item of order.items) {
        // -----------------------------------------------
        // KEMBALIKAN SAHAM
        // -----------------------------------------------

        if (item.shareId) {
          const share = await queryRunner.manager.findOne(LivestockShare, {
            where: { id: item.shareId },
            lock: { mode: 'pessimistic_write' },
          });

          if (
            share &&
            share.status === ShareStatus.RESERVED &&
            share.buyerId === order.buyerId
          ) {
            share.status = ShareStatus.AVAILABLE;
            share.buyerId = null;

            await queryRunner.manager.save(LivestockShare, share);

            await this.refreshLivestockStatus(
              queryRunner.manager,
              share.livestockId,
            );
          }

          // -----------------------------------------------
          // KEMBALIKAN STOK HEWAN UTUH
          // -----------------------------------------------
        } else {
          const livestock = await queryRunner.manager.findOne(Livestock, {
            where: { id: item.livestockId },
            lock: { mode: 'pessimistic_write' },
          });

          if (livestock) {
            livestock.reservedStock = Math.max(
              0,
              Number(livestock.reservedStock) - Number(item.quantity),
            );

            await queryRunner.manager.save(Livestock, livestock);

            await this.refreshLivestockStatus(
              queryRunner.manager,
              livestock.id,
            );
          }
        }
      }

      order.status = OrderStatus.EXPIRED;
      await queryRunner.manager.save(Order, order);

      await queryRunner.commitTransaction();

      this.logger.log(`Order ${order.orderNumber} berhasil EXPIRED`);
    } catch (error) {
      await queryRunner.rollbackTransaction();

      this.logger.error(`Gagal meng-expire order #${orderId}`, error);
    } finally {
      await queryRunner.release();
    }
  }

  // =========================================================
  // KONFIRMASI PEMBAYARAN BERHASIL
  // =========================================================

  async confirmPaidOrder(orderId: number) {
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(Order, {
        where: { id: orderId },
        relations: { items: true },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException('Pesanan tidak ditemukan');
      }

      if (order.status === OrderStatus.PAID) {
        await queryRunner.commitTransaction();
        return order;
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new BadRequestException(
          `Pesanan tidak bisa dibayar karena statusnya ${order.status}`,
        );
      }

      if (!order.expiresAt || order.expiresAt.getTime() <= Date.now()) {
        throw new BadRequestException(
          'Batas waktu pembayaran pesanan sudah berakhir',
        );
      }

      for (const item of order.items) {
        // Pembayaran saham/patungan.
        if (item.shareId) {
          const share = await queryRunner.manager.findOne(LivestockShare, {
            where: { id: item.shareId },
            lock: { mode: 'pessimistic_write' },
          });

          if (
            !share ||
            share.status !== ShareStatus.RESERVED ||
            share.buyerId !== order.buyerId
          ) {
            throw new BadRequestException('Reservasi saham tidak valid');
          }

          share.status = ShareStatus.SOLD;
          await queryRunner.manager.save(LivestockShare, share);

          await this.refreshLivestockStatus(
            queryRunner.manager,
            share.livestockId,
          );
        } else {
          // Pembayaran hewan utuh.
          const livestock = await queryRunner.manager.findOne(Livestock, {
            where: { id: item.livestockId },
            lock: { mode: 'pessimistic_write' },
          });

          if (!livestock) {
            throw new NotFoundException(
              `Ternak #${item.livestockId} tidak ditemukan`,
            );
          }

          const quantity = Number(item.quantity);

          if (
            Number(livestock.reservedStock) < quantity ||
            Number(livestock.stock) < quantity
          ) {
            throw new BadRequestException('Stok reservasi tidak valid');
          }

          livestock.stock = Number(livestock.stock) - quantity;
          livestock.reservedStock = Number(livestock.reservedStock) - quantity;

          await queryRunner.manager.save(Livestock, livestock);

          await this.refreshLivestockStatus(queryRunner.manager, livestock.id);
        }
      }

      order.status = OrderStatus.PAID;

      await queryRunner.manager.save(Order, order);

      await queryRunner.commitTransaction();

      return order;
    } catch (error) {
      await queryRunner.rollbackTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      throw new BadRequestException('Gagal mengonfirmasi pembayaran');
    } finally {
      await queryRunner.release();
    }
  }

  // =========================================================
  // SEMBUNYIKAN ORDER DARI RIWAYAT CUSTOMER
  // =========================================================

  async hideMyOrder(buyerId: number, orderId: number) {
    const order = await this.orderRepo.findOne({
      where: {
        id: orderId,
        buyerId,
      },
    });

    if (!order) {
      throw new NotFoundException('Pesanan tidak ditemukan');
    }

    if (
      order.status !== OrderStatus.EXPIRED &&
      order.status !== OrderStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Hanya pesanan expired atau cancelled yang dapat dihapus dari riwayat',
      );
    }

    if (order.isHidden) {
      throw new BadRequestException(
        'Pesanan sudah dihapus dari riwayat',
      );
    }

    order.isHidden = true;

    await this.orderRepo.save(order);

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      isHidden: true,
    };
  }

  // =========================================================
  // RIWAYAT PESANAN CUSTOMER
  // =========================================================

  async findMyOrders(buyerId: number) {
    return this.orderRepo.find({
      where: {
        buyerId,
        isHidden: false,
      },
      relations: {
        items: { livestock: true },
      },
      order: { createdAt: 'DESC' },
    });
  }

  // =========================================================
  // RIWAYAT PESANAN FARMER
  // =========================================================

  async findFarmerOrders(userId: number) {
    const farmer = await this.farmerRepo.findOneBy({ userId });

    if (!farmer) {
      throw new NotFoundException('Profil peternak tidak ditemukan');
    }

    return this.orderItemRepo.find({
      where: {
        livestock: { sellerId: farmer.id },
      },
      relations: {
        order: { buyer: true },
        livestock: true,
      },
      order: { id: 'DESC' },
    });
  }

  async cancelOrder(orderId: number, reason: string) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(Order, {
        where: { id: orderId },
        relations: { items: { livestock: true, share: true } },
      });

      if (!order) throw new NotFoundException(`Order #${orderId} tidak ditemukan`);
      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException('Order sudah dibatalkan');
      }
      if (order.status === OrderStatus.COMPLETED) {
        throw new BadRequestException('Order sudah selesai, tidak bisa dibatalkan');
      }
      if (order.status === OrderStatus.SHIPPED) {
        throw new BadRequestException('Order sudah dikirim, tidak bisa dibatalkan otomatis');
      }

      // 1. Update status order
      order.status = OrderStatus.CANCELLED;
      order.autoCancelledAt = new Date();
      await queryRunner.manager.save(order);

      // 2. Restore stok & status
      for (const item of order.items) {
        if (item.shareId) {
          // Restore share
          await queryRunner.manager.update(LivestockShare, item.shareId, {
            status: ShareStatus.AVAILABLE,
            buyerId: null,
          });

          // Cek apakah sapi sebelumnya 'sold' karena semua saham habis, lalu kembalikan
          const share = await queryRunner.manager.findOne(LivestockShare, {
            where: { id: item.shareId },
          });
          if (share) {
            await queryRunner.manager.update(Livestock, share.livestockId, {
              status: LivestockStatus.AVAILABLE,
            });
          }
        } else if (item.livestockId) {
          // Restore ternak utuh
          await queryRunner.manager.update(Livestock, item.livestockId, {
            status: LivestockStatus.AVAILABLE,
            stock: () => `stock + ${item.quantity}`,
          });
        }
      }

      // 3. Tandai payment perlu refund
      const payment = await queryRunner.manager.findOne(Payment, {
        where: { orderId: order.id },
      });
      if (payment) {
        payment.status = PaymentStatus.REFUND_PENDING;
        await queryRunner.manager.save(payment);
      }

      await queryRunner.commitTransaction();
      return order;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // =========================================================
// SEMUA PESANAN UNTUK ADMIN
// =========================================================

async findAllForAdmin(status?: OrderStatus) {
  return this.orderRepo.find({
    where: status ? { status } : {},
    relations: {
      buyer: true,
      items: {
        livestock: true,
        share: true,
      },
      },
      order: { createdAt: 'DESC' },
    });
  }

async confirmDelivery(buyerId: number, orderId: number, code: string) {
  const queryRunner = this.dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const order = await queryRunner.manager.findOne(Order, {
      where: { id: orderId, buyerId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!order) throw new NotFoundException('Order tidak ditemukan');
    if (order.status !== OrderStatus.SHIPPED) {
      throw new BadRequestException('Order belum dikirim');
    }
    if (order.deliveryCode !== code) {
      throw new BadRequestException('Kode pengiriman salah');
    }

    order.status = OrderStatus.COMPLETED;
    order.deliveryConfirmedAt = new Date();
    await queryRunner.manager.save(order);

    // Update shipment jika ada
    await queryRunner.manager.update(
      Shipment,
      { orderId: order.id },
      { status: ShipmentStatus.DELIVERED, deliveredAt: new Date() },
    );

      await queryRunner.commitTransaction();
      return order;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
