import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus, OrderType } from './entities/order.entity.js';
import { OrderItem } from './entities/order-item.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { Livestock, LivestockStatus } from '../livestock/entities/livestock.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { LivestockShare, ShareStatus } from '../livestock/entities/livestock-share.entity.js';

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
    @InjectRepository(LivestockShare)
    private shareRepo: Repository<LivestockShare>,
  ) {}

  async create(buyerId: number, dto: CreateOrderDto) {
    // 1. Validasi & Hitung Total
    let totalAmount = 0;
    const orderItemsData: Partial<OrderItem>[] = [];
    const livestockToUpdate: { id: number, qty: number }[] = [];
    const sharesToUpdate: { id: number, buyerId: number }[] = [];

    for (const item of dto.items) {
      if (item.shareId) {
        // --- LOGIKA PEMBELIAN SAHAM (PATUNGAN) ---
        const share = await this.shareRepo.findOne({
          where: { id: item.shareId },
          relations: { livestock: true },
        });

        if (!share) throw new NotFoundException(`Saham #${item.shareId} tidak ditemukan`);
        if (share.status !== ShareStatus.AVAILABLE) {
          throw new BadRequestException(`Saham #${share.shareNumber} sudah terjual`);
        }

        totalAmount += Number(share.price);
        
        orderItemsData.push({
          shareId: share.id,
          livestockId: share.livestockId, // Tetap simpan livestockId untuk referensi
          price: share.price,
          quantity: 1, // 1 saham = 1 quantity
          subtotal: Number(share.price),
        });

        sharesToUpdate.push({ id: share.id, buyerId });
      } else if (item.livestockId) {
        // --- LOGIKA PEMBELIAN HEWAN UTUH (BIASA) ---
        const livestock = await this.livestockRepo.findOne({
          where: { id: item.livestockId, status: LivestockStatus.AVAILABLE },
        });

        if (!livestock) throw new NotFoundException(`Ternak #${item.livestockId} tidak tersedia`);
        if (livestock.stock < item.quantity) {
          throw new BadRequestException(`Stok untuk ${livestock.title} tidak mencukupi`);
        }

        const subtotal = Number(livestock.price) * item.quantity;
        totalAmount += subtotal;

        orderItemsData.push({
          livestockId: livestock.id,
          price: livestock.price,
          quantity: item.quantity,
          subtotal: subtotal,
        });

        livestockToUpdate.push({ id: livestock.id, qty: item.quantity });
      } else {
        throw new BadRequestException('Item harus memiliki livestockId atau shareId');
      }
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
      // Validasi: Jika DONATION, pastikan recipientName & recipientAddress diisi
      if (dto.orderType === OrderType.DONATION) {
        if (!dto.recipientName || !dto.recipientAddress) {
          throw new BadRequestException('Nama dan alamat penerima donasi wajib diisi');
        }
      }
      const order = queryRunner.manager.create(Order, {
        orderNumber,
        buyerId,
        orderType: dto.orderType || OrderType.SALE, // Default ke SALE jika tidak diisi
        totalAmount,
        status: OrderStatus.PENDING,
        shippingAddress: dto.shippingAddress,
        notes: dto.notes,
        recipientName: dto.recipientName,       // <-- Tambahan
        recipientAddress: dto.recipientAddress, // <-- Tambahan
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

      // D. Update Status Saham & Cek Apakah Sapi Patungan Sudah Habis
      for (const share of sharesToUpdate) {
        // Tandai saham sudah terjual
        await queryRunner.manager.update(LivestockShare, share.id, {
          status: ShareStatus.SOLD,
          buyerId: share.buyerId,
      });

      // Cek apakah semua saham di sapi tersebut sudah habis
      const shareData = await queryRunner.manager.findOne(LivestockShare, { where: { id: share.id } });
        if (shareData) {
          const remainingShares = await queryRunner.manager.count(LivestockShare, {
            where: { livestockId: shareData.livestockId, status: ShareStatus.AVAILABLE },
          });

          // Jika tidak ada lagi saham yang tersisa (0), ubah status Sapi jadi SOLD
          if (remainingShares === 0) {
            await queryRunner.manager.update(Livestock, shareData.livestockId, {
              status: LivestockStatus.SOLD,
            });
          }
        }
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