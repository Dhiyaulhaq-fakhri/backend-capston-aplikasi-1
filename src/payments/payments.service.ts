import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Midtrans from 'midtrans-client';
import { Payment, PaymentStatus } from './entities/payment.entity.js';
import { Order, OrderStatus } from '../orders/entities/order.entity.js';

@Injectable()
export class PaymentsService {
    private snap: Midtrans.Snap;

    constructor(
        @InjectRepository(Payment)
        private paymentRepo: Repository<Payment>,
        @InjectRepository(Order)
        private orderRepo: Repository<Order>,
    ) {
        // Inisialisasi Midtrans Snap
        this.snap = new Midtrans.Snap({
        isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
        serverKey: process.env.MIDTRANS_SERVER_KEY!,
        clientKey: process.env.MIDTRANS_CLIENT_KEY!,
        });
    }

    async createPayment(orderId: number, userId: number) {
        // 1. Cek order milik user dan statusnya masih PENDING
        const order = await this.orderRepo.findOne({
        where: { id: orderId, buyerId: userId },
        relations: { buyer: true },
        });

        if (!order) {
        throw new NotFoundException(`Order #${orderId} tidak ditemukan`);
        }
        if (order.status !== OrderStatus.PENDING) {
        throw new BadRequestException(`Order #${orderId} tidak dalam status PENDING (status: ${order.status})`);
        }

        // 2. Cek apakah sudah pernah dibuatkan payment sebelumnya
        let payment = await this.paymentRepo.findOneBy({ orderId });
        
        // Jika sudah ada dan masih pending, kita bisa pakai token yang lama (atau buat baru)
        // Untuk kesederhanaan, kita selalu buat transaksi baru ke Midtrans jika belum ada snapToken
        if (!payment) {
        payment = this.paymentRepo.create({
            orderId,
            grossAmount: order.totalAmount,
            status: PaymentStatus.PENDING,
        });
        await this.paymentRepo.save(payment);
        }

        // 3. Panggil Midtrans Snap API
        const parameter = {
        transaction_details: {
            order_id: order.orderNumber, // Gunakan orderNumber sebagai order_id di Midtrans
            gross_amount: Math.round(Number(order.totalAmount)), // Midtrans butuh integer
        },
        customer_details: {
            first_name: order.buyer.name,
            email: order.buyer.email,
            phone: order.buyer.phone || '',
        },
        credit_card: {
            secure: true,
        },
        };

        try {
        const transaction = await this.snap.createTransaction(parameter);
        
        // 4. Simpan snapToken dan redirectUrl ke database
        payment.snapToken = transaction.token;
        payment.redirectUrl = transaction.redirect_url;
        await this.paymentRepo.save(payment);

        return {
            snapToken: payment.snapToken,
            redirectUrl: payment.redirectUrl,
        };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            throw new BadRequestException(`Gagal membuat transaksi Midtrans: ${message}`);
        }
    }
}