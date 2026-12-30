import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Midtrans from 'midtrans-client';

import { Payment, PaymentStatus } from './entities/payment.entity.js';

import { Order, OrderStatus } from '../orders/entities/order.entity.js';

import { OrdersService } from '../orders/orders.service.js';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  private snap: Midtrans.Snap;
  private coreApi: any;

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,

    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,

    private readonly ordersService: OrdersService,
  ) {
    const config = {
      isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
      serverKey: process.env.MIDTRANS_SERVER_KEY!,
      clientKey: process.env.MIDTRANS_CLIENT_KEY!,
    };

    this.snap = new Midtrans.Snap(config);
    this.coreApi = new Midtrans.CoreApi(config);
  }

  // =========================================================
  // MEMBUAT PEMBAYARAN
  // =========================================================

  async createPayment(orderId: number, userId: number) {
    const order = await this.orderRepo.findOne({
      where: {
        id: orderId,
        buyerId: userId,
      },
      relations: {
        buyer: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order #${orderId} tidak ditemukan`);
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestException(
        `Order tidak dapat dibayar. Status: ${order.status}`,
      );
    }

    if (!order.expiresAt || order.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'Waktu pembayaran sudah habis. Silakan buat pesanan baru.',
      );
    }

    let payment = await this.paymentRepo.findOneBy({
      orderId,
    });

    // Gunakan token yang sudah ada jika masih tersedia.
    if (payment?.snapToken && payment.redirectUrl) {
      return {
        snapToken: payment.snapToken,
        redirectUrl: payment.redirectUrl,
        expiresAt: order.expiresAt,
      };
    }

    if (!payment) {
      payment = this.paymentRepo.create({
        orderId,
        grossAmount: order.totalAmount,
        status: PaymentStatus.PENDING,
      });

      await this.paymentRepo.save(payment);
    }

    const parameter = {
      transaction_details: {
        order_id: order.orderNumber,
        gross_amount: Math.round(Number(order.totalAmount)),
      },
      customer_details: {
        first_name: order.buyer.name,
        email: order.buyer.email,
        phone: order.buyer.phone || '',
      },
      credit_card: {
        secure: true,
      },
      expiry: {
        unit: 'minute',
        duration: Math.max(
          1,
          Math.floor((order.expiresAt.getTime() - Date.now()) / 60000),
        ),
      },
    };

    try {
      const transaction = await this.snap.createTransaction(parameter);

      payment.snapToken = transaction.token;
      payment.redirectUrl = transaction.redirect_url;

      await this.paymentRepo.save(payment);

      return {
        snapToken: payment.snapToken,
        redirectUrl: payment.redirectUrl,
        expiresAt: order.expiresAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';

      throw new BadRequestException(
        `Gagal membuat transaksi Midtrans: ${message}`,
      );
    }
  }

  // =========================================================
  // NOTIFIKASI PEMBAYARAN DARI MIDTRANS
  // =========================================================

  async handleNotification(notification: any) {
    try {
      // CoreApi memverifikasi notifikasi ke Midtrans.
      const statusResponse =
        await this.coreApi.transaction.notification(notification);

      const orderNumber = statusResponse.order_id;
      const transactionStatus = statusResponse.transaction_status;
      const fraudStatus = statusResponse.fraud_status;

      const order = await this.orderRepo.findOne({
        where: {
          orderNumber,
        },
      });

      if (!order) {
        throw new NotFoundException(`Order ${orderNumber} tidak ditemukan`);
      }

      const payment = await this.paymentRepo.findOneBy({
        orderId: order.id,
      });

      if (!payment) {
        throw new NotFoundException('Data pembayaran tidak ditemukan');
      }

      // Pastikan nominal transaksi sesuai dengan order.
      if (
        Math.round(Number(statusResponse.gross_amount)) !==
        Math.round(Number(order.totalAmount))
      ) {
        throw new BadRequestException(
          'Nominal pembayaran tidak sesuai dengan pesanan',
        );
      }

      // -----------------------------------------------------
      // PEMBAYARAN BERHASIL
      // -----------------------------------------------------

      if (
        transactionStatus === 'settlement' ||
        (transactionStatus === 'capture' && fraudStatus === 'accept')
      ) {
        if (order.status === OrderStatus.PAID) {
          return { message: 'Pembayaran sudah dikonfirmasi' };
        }

        // Jika sudah expired, jangan mengubah order menjadi PAID.
        if (
          order.status !== OrderStatus.PENDING ||
          !order.expiresAt ||
          order.expiresAt.getTime() <= Date.now()
        ) {
          this.logger.error(
            `Pembayaran ${orderNumber} diterima setelah order tidak berlaku. Perlu rekonsiliasi.`,
          );

          throw new BadRequestException(
            'Pembayaran diterima setelah pesanan kedaluwarsa. Perlu pemeriksaan admin.',
          );
        }

        await this.ordersService.confirmPaidOrder(order.id);

        payment.status = PaymentStatus.PAID;
        payment.transactionId = statusResponse.transaction_id;
        payment.paymentType = statusResponse.payment_type || null;
        payment.paidAt = new Date();

        await this.paymentRepo.save(payment);

        return {
          message: 'Pembayaran berhasil dikonfirmasi',
        };
      }

      // -----------------------------------------------------
      // PEMBAYARAN PENDING
      // -----------------------------------------------------

      if (transactionStatus === 'pending') {
        payment.status = PaymentStatus.PENDING;
        await this.paymentRepo.save(payment);

        return {
          message: 'Pembayaran masih menunggu',
        };
      }

      // -----------------------------------------------------
      // PEMBAYARAN GAGAL / DIBATALKAN / EXPIRED MIDTRANS
      // -----------------------------------------------------

      if (
        transactionStatus === 'deny' ||
        transactionStatus === 'cancel' ||
        transactionStatus === 'expire'
      ) {
        payment.status =
          transactionStatus === 'expire'
            ? PaymentStatus.EXPIRED
            : transactionStatus === 'cancel'
              ? PaymentStatus.CANCELLED
              : PaymentStatus.FAILED;

        payment.transactionId = statusResponse.transaction_id;

        await this.paymentRepo.save(payment);

        // Reservasi order tetap dikelola oleh batas waktu
        // backend. Scheduler akan melepaskannya saat expired.
        return {
          message: 'Status pembayaran diperbarui',
        };
      }

      return {
        message: 'Notifikasi diterima',
      };
    } catch (error) {
      this.logger.error('Gagal memproses notifikasi Midtrans', error);

      throw error;
    }
  }

  async findAllForAdmin(status?: PaymentStatus) {
    return this.paymentRepo.find({
      where: status ? { status } : {},
      relations: { order: { buyer: true } },
      order: { createdAt: 'DESC' },
    });
  }
}
