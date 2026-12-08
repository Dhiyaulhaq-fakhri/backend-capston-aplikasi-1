import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity.js';
import { Order, OrderStatus } from '../orders/entities/order.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { CreateReviewDto } from './dto/create-review.dto.js';

@Injectable()
export class ReviewsService {
    constructor(
        @InjectRepository(Review) private reviewRepo: Repository<Review>,
        @InjectRepository(Order) private orderRepo: Repository<Order>,
        @InjectRepository(FarmerProfile) private farmerRepo: Repository<FarmerProfile>,
    ) {}

    async create(reviewerId: number, dto: CreateReviewDto) {
        // 1. Cek apakah order ada dan statusnya COMPLETED
        const order = await this.orderRepo.findOne({
        where: { id: dto.orderId },
        relations: { items: { livestock: { seller: true } } },
        });

        if (!order) throw new NotFoundException('Pesanan tidak ditemukan');
        if (order.buyerId !== reviewerId) throw new BadRequestException('Kamu tidak berhak me-review pesanan ini');
        if (order.status !== OrderStatus.COMPLETED) throw new BadRequestException('Hanya pesanan yang sudah selesai bisa di-review');

        // 2. Cek apakah sudah pernah di-review
        const existing = await this.reviewRepo.findOneBy({ orderId: dto.orderId });
        if (existing) throw new BadRequestException('Pesanan ini sudah pernah di-review');

        // 3. Ambil farmerId dari ternak pertama di order tersebut
        // (Asumsi: 1 order hanya dari 1 toko/farmer)
        const farmerId = order.items[0]?.livestock?.seller?.id;
        if (!farmerId) throw new BadRequestException('Data peternak tidak ditemukan di pesanan ini');

        // 4. Simpan Review
        const review = this.reviewRepo.create({
        orderId: dto.orderId,
        reviewerId,
        farmerId,
        rating: dto.rating,
        comment: dto.comment,
        });
        await this.reviewRepo.save(review);

        // 5. Hitung ulang rata-rata rating farmer
        await this.recalculateFarmerRating(farmerId);

        return review;
    }

    private async recalculateFarmerRating(farmerId: number) {
        // Hitung rata-rata dan total dari tabel Review
        const result = await this.reviewRepo
        .createQueryBuilder('review')
        .select('AVG(review.rating)', 'avg')
        .addSelect('COUNT(review.id)', 'count')
        .where('review.farmerId = :farmerId', { farmerId })
        .getRawOne();

        const average = parseFloat(result.avg) || 0;
        const total = parseInt(result.count) || 0;

        // Update ke tabel FarmerProfile
        await this.farmerRepo.update(farmerId, {
        averageRating: average,
        totalReviews: total,
        });
    }
}