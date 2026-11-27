import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus, OrderType } from './entities/order.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { Livestock, LivestockStatus } from '../livestock/entities/livestock.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,
    @InjectRepository(OrderItem)
    private orderItemRepo: Repository<OrderItem>,
    @InjectRepository(Livestock)
    private livestockRepo: Repository<Livestock>,
    @InjectRepository(FarmerProfile) // <-- Tambahkan ini
    private farmerRepo: Repository<FarmerProfile>, // <-- Dan ini
    private dataSource: DataSource, // Untuk Database Transaction
  ) {}

  async create(buyerId: number, dto: CreateOrderDto) {
    // 1. Validasi: Pastikan semua ternak yang dibeli ada dan stoknya tersedia
    const livestockIds = dto.items.map((item) => item.livestockId);
    const livestocks = await this.livestockRepo.find({
      where: livestockIds.map((id) => ({ id, status: LivestockStatus.AVAILABLE })),
    });

    if (livestocks.length !== livestockIds.length) {
      throw new BadRequestException('Beberapa ternak tidak ditemukan atau sudah terjual');
    }

    // 2. Hitung totalAmount dan siapkan data OrderItem
    let totalAmount = 0;
    const orderItemsData: Partial<OrderItem>[] = [];

    for (const item of dto.items) {
      const livestock = livestocks.find((l) => l.id === item.livestockId);
      if (!livestock) continue;

      // Cek stok (jika stoknya 0, tidak bisa dibeli)
      if (livestock.stock < item.quantity) {
        throw new BadRequestException(`Stok untuk ${livestock.title} tidak mencukupi`);
      }

      const subtotal = Number(livestock.price) * item.quantity;
      totalAmount += subtotal;

      orderItemsData.push({
        livestockId: livestock.id,
        price: livestock.price, // Simpan snapshot harga
        quantity: item.quantity,
        subtotal: subtotal,
      });
    }

    // 3. Generate Order Number (Contoh: INV-20261127-1234)
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD
    const randomStr = Math.floor(1000 + Math.random() * 9000); // 4 digit acak
    const orderNumber = `INV-${dateStr}-${randomStr}`;

    // 4. Simpan ke Database menggunakan Transaction
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // A. Simpan Order
      const order = queryRunner.manager.create(Order, {
        orderNumber,
        buyerId,
        orderType: OrderType.SALE,
        totalAmount,
        status: OrderStatus.PENDING,
        shippingAddress: dto.shippingAddress,
        notes: dto.notes,
      });
      const savedOrder = await queryRunner.manager.save(order);

      // B. Simpan OrderItems
      const orderItems = orderItemsData.map((item) => 
        queryRunner.manager.create(OrderItem, {
          ...item,
          orderId: savedOrder.id,
        })
      );
      await queryRunner.manager.save(orderItems);

      // C. Update status Livestock menjadi SOLD (karena sudah dipesan)
      for (const item of dto.items) {
        await queryRunner.manager.update(Livestock, item.livestockId, {
          status: LivestockStatus.SOLD,
          stock: () => `stock - ${item.quantity}`, // Kurangi stok
        });
      }

      await queryRunner.commitTransaction();

      // Kembalikan data order beserta items
      return this.orderRepo.findOne({
        where: { id: savedOrder.id },
        relations: { items: { livestock: true }, buyer: true },
      });

    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw new BadRequestException('Gagal membuat pesanan, silakan coba lagi');
    } finally {
      await queryRunner.release();
    }
  }

  // 2. Riwayat pesanan untuk Customer
  async findMyOrders(buyerId: number) {
    return this.orderRepo.find({
      where: { buyerId },
      relations: { items: { livestock: true } },
      order: { createdAt: 'DESC' },
    });
  }

  // 3. Riwayat pesanan masuk untuk Farmer
  async findFarmerOrders(userId: number) {
    // Cari tahu FarmerProfile milik user ini
    const farmer = await this.farmerRepo.findOneBy({ userId });
    if (!farmer) throw new NotFoundException('Profil peternak tidak ditemukan');

    // Cari OrderItem yang livestock.sellerId-nya = farmer.id
    const orderItems = await this.orderItemRepo.find({
      where: { livestock: { sellerId: farmer.id } },
      relations: { order: { buyer: true }, livestock: true },
      order: { id: 'DESC' },
    });

    return orderItems;
  }
}