import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Livestock, LivestockStatus } from './entities/livestock.entity.js';
import { LivestockImage, LivestockImageType } from './entities/livestock-image.entity.js';
import { CreateLivestockDto } from './dto/create-livestock.dto.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { processAndSaveImage } from '../common/helpers/file-upload.helper.js';
import { UpdateLivestockDto } from './dto/update-livestock.dto.js';
import { LivestockShare, ShareStatus } from './entities/livestock-share.entity.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { VerifyLivestockDto } from './dto/verify-livestock.dto.js';
import { calculateCurrentAge, isAgeEnoughForQurban } from '../common/helpers/age.helper.js';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Logger } from '@nestjs/common';

@Injectable()
export class LivestockService {
    private readonly logger = new Logger(LivestockService.name);

    constructor(
        @InjectRepository(Livestock)
        private livestockRepo: Repository<Livestock>,
        @InjectRepository(LivestockImage)
        private imageRepo: Repository<LivestockImage>,
        @InjectRepository(FarmerProfile)
        private farmerRepo: Repository<FarmerProfile>,
        @InjectRepository(LivestockShare) // <-- Tambahkan ini
        private shareRepo: Repository<LivestockShare>, // <-- Dan ini
        @InjectRepository(OrderItem)
        private orderItemRepo: Repository<OrderItem>,
    ) {}

    async create(
        userId: number,
        dto: CreateLivestockDto,
        files: {
            images?: Express.Multer.File[];
            verificationImages?: Express.Multer.File[];
        },
        ) {
        const catalogFiles = files.images ?? [];
        const verificationFiles = files.verificationImages ?? [];

        if (catalogFiles.length === 0) {
            throw new BadRequestException('Minimal harus mengunggah 1 foto katalog');
        }

        const farmer = await this.farmerRepo.findOneBy({ userId });
        if (!farmer) {
            throw new NotFoundException('Profil peternak tidak ditemukan. Pastikan kamu sudah jadi Mitra.');
        }

        // 1. Simpan ternak dengan status PENDING_VERIFICATION
        const livestock = this.livestockRepo.create({
            ...dto,
            ageUpdatedAt: dto.ageUpdatedAt ? new Date(dto.ageUpdatedAt) : new Date(),
            agePassed: false,
            sellerId: farmer.id,
            status: LivestockStatus.PENDING_VERIFICATION,
        });
        const savedLivestock = await this.livestockRepo.save(livestock);

        // 2. Proses foto katalog (type: CATALOG)
        const catalogImages = await Promise.all(
            catalogFiles.map(async (file, index) => {
            const url = await processAndSaveImage(file, 'catalog');
            return this.imageRepo.create({
                url,
                order: index,
                livestockId: savedLivestock.id,
                type: LivestockImageType.CATALOG,
            });
            }),
        );
        await this.imageRepo.save(catalogImages);

        // 3. Proses foto verifikasi (type: VERIFICATION)
        const verificationImages = await Promise.all(
            verificationFiles.map(async (file, index) => {
            const url = await processAndSaveImage(file, 'verify');
            return this.imageRepo.create({
                url,
                order: index,
                livestockId: savedLivestock.id,
                type: LivestockImageType.VERIFICATION,
            });
            }),
        );
        if (verificationImages.length > 0) {
            await this.imageRepo.save(verificationImages);
        }

        // 4. Generate saham jika isShareable (seperti sebelumnya)
        if (savedLivestock.isShareable && savedLivestock.shareCount && savedLivestock.shareCount > 1) {
            const pricePerShare = Number(savedLivestock.price) / savedLivestock.shareCount;
            const sharesData = [];
            for (let i = 1; i <= savedLivestock.shareCount; i++) {
            sharesData.push({
                livestockId: savedLivestock.id,
                shareNumber: i,
                price: pricePerShare,
                status: ShareStatus.AVAILABLE,
            });
            }
            await this.shareRepo.save(sharesData);
        }

        // 5. Kembalikan data
        return this.livestockRepo.findOne({
            where: { id: savedLivestock.id },
            relations: { images: true, seller: true, shares: true },
        });
    }

    // METHOD BARU UNTUK SPRINT 4
    async findAll() {
    const livestock = await this.livestockRepo.find({
        where: { status: LivestockStatus.AVAILABLE },
        relations: { images: true, seller: true },
        order: { createdAt: 'DESC' },
    });

    return livestock.map((item) => ({
        ...item,
        availableStock: Math.max(
        0,
        Number(item.stock) - Number(item.reservedStock),
        ),
        age: calculateCurrentAge(item.ageYear, item.ageMonth, item.ageUpdatedAt),
    }));
    }

    // METHOD BARU UNTUK SPRINT 4
    async findOne(id: number) {
    const livestock = await this.livestockRepo.findOne({
        where: { id },
        relations: {
        images: true,
        seller: true,
        shares: true,
        },
        order: {
        images: {
            order: 'ASC',
        },
        },
    });

    if (!livestock) {
        throw new NotFoundException(
        `Ternak dengan ID #${id} tidak ditemukan`,
        );
    }

    return {
        ...livestock,
        availableStock: Math.max(
        0,
        Number(livestock.stock) - Number(livestock.reservedStock),
        ),
        age: calculateCurrentAge(livestock.ageYear, livestock.ageMonth, livestock.ageUpdatedAt),
    };
    }

    async update(id: number, userId: number, dto: UpdateLivestockDto) {
        // 1. Cari ternaknya
        const livestock = await this.livestockRepo.findOne({
        where: { id },
        relations: { seller: true }, // Ambil data seller untuk cek kepemilikan
        });
        if (!livestock) throw new NotFoundException(`Ternak #${id} tidak ditemukan`);

        // 2. Cari tahu FarmerProfile milik user yang login
        const farmer = await this.farmerRepo.findOneBy({ userId });
        
        // 3. Cek kepemilikan: Apakah ternak ini milik farmer tersebut?
        if (!farmer || livestock.sellerId !== farmer.id) {
        throw new ForbiddenException('Kamu tidak berhak mengubah ternak milik orang lain');
        }

        // 4. Update data
        Object.assign(livestock, dto);
        return this.livestockRepo.save(livestock);
    }

    async remove(id: number, userId: number) {
        const livestock = await this.livestockRepo.findOneBy({ id });
        if (!livestock) throw new NotFoundException(`Ternak #${id} tidak ditemukan`);

        // Cek kepemilikan
        const farmer = await this.farmerRepo.findOneBy({ userId });
        if (!farmer || livestock.sellerId !== farmer.id) {
        throw new ForbiddenException('Kamu tidak berhak menghapus ternak milik orang lain');
        }

        // Cek apakah ternak ini sudah pernah masuk ke pesanan (OrderItem)
        const isSold = await this.orderItemRepo.findOne({
        where: { livestockId: id },
        });

        if (isSold) {
        // Jika sudah pernah dibeli: Soft Delete (sembunyikan dari katalog, simpan riwayat)
        await this.livestockRepo.softDelete(id);
        return { deleted: true, type: 'soft' };
        } else {
        // Jika belum pernah dibeli: Hard Delete (hapus permanen)
        await this.livestockRepo.delete(id);
        return { deleted: true, type: 'hard' };
        }
    }

    async findPendingVerification() {
        return this.livestockRepo.find({
            where: { status: LivestockStatus.PENDING_VERIFICATION },
            relations: { images: true, seller: true },
            order: { createdAt: 'ASC' },
        });
    }

    async verifyLivestock(id: number, dto: VerifyLivestockDto) {
        const livestock = await this.livestockRepo.findOneBy({ id });
        if (!livestock) {
            throw new NotFoundException(`Ternak #${id} tidak ditemukan`);
        }
        if (livestock.status !== LivestockStatus.PENDING_VERIFICATION) {
            throw new BadRequestException('Ternak tidak dalam status pending verifikasi');
        }

        if (dto.isApproved) {
            livestock.status = LivestockStatus.AVAILABLE;
            livestock.verifiedAt = new Date();
            livestock.verificationNote = null;

            const age = calculateCurrentAge(livestock.ageYear, livestock.ageMonth, livestock.ageUpdatedAt);
            livestock.agePassed = isAgeEnoughForQurban(livestock.type, age);
        } else {
            livestock.status = LivestockStatus.INACTIVE;
            livestock.verificationNote = dto.note ?? 'Ditolak oleh admin';
        }

        return this.livestockRepo.save(livestock);
    }

    async findAllForAdmin(status?: LivestockStatus) {
        return this.livestockRepo.find({
            where: status ? { status } : {},
            relations: { images: true, seller: true },
            order: { createdAt: 'DESC' },
        });
    }

    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async updateAgePassed() {
    this.logger.log('Mulai update agePassed...');
    const start = Date.now();

    const batchSize = 100;
    let offset = 0;
    let totalUpdated = 0;

    while (true) {
        const list = await this.livestockRepo.find({
        where: {
            status: LivestockStatus.AVAILABLE,
            agePassed: false,
        },
        take: batchSize,
        skip: offset,
        });

        if (list.length === 0) break;

        const idsToUpdate: number[] = [];
        for (const ls of list) {
        const age = calculateCurrentAge(ls.ageYear, ls.ageMonth, ls.ageUpdatedAt);
        if (isAgeEnoughForQurban(ls.type, age)) {
            idsToUpdate.push(ls.id);
        }
        }

        if (idsToUpdate.length > 0) {
        await this.livestockRepo.update(idsToUpdate, { agePassed: true });
        totalUpdated += idsToUpdate.length;
        }

        offset += batchSize;
    }

    this.logger.log(`Selesai update agePassed. Total: ${totalUpdated}, durasi: ${Date.now() - start}ms`);
    }
}