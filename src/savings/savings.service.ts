import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Saving, SavingsStatus } from './entities/saving.entity.js';
import { SavingsTransaction, TransactionType } from './entities/savings-transaction.entity.js';
import { CreateSavingDto } from './dto/create-saving.dto.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';

@Injectable()
export class SavingsService {
    constructor(
        @InjectRepository(Saving)
        private savingRepo: Repository<Saving>,
        @InjectRepository(SavingsTransaction)
        private trxRepo: Repository<SavingsTransaction>,
    ) {}

    // 1. Membuat Target Tabungan Baru
    async createSaving(userId: number, dto: CreateSavingDto) {
        // Cek apakah user sudah punya tabungan aktif
        const existing = await this.savingRepo.findOneBy({ userId, status: SavingsStatus.ACTIVE });
        if (existing) {
        throw new BadRequestException('Kamu masih punya target tabungan aktif. Selesaikan dulu sebelum membuat yang baru.');
        }

        const saving = this.savingRepo.create({
        userId,
        targetAmount: dto.targetAmount,
        targetDate: new Date(dto.targetDate),
        status: SavingsStatus.ACTIVE,
        });

        return this.savingRepo.save(saving);
    }

    // 2. Mendapatkan Tabungan Aktif Milik User (Beserta Saldo & Riwayat)
    async getMyActiveSaving(userId: number) {
        const saving = await this.savingRepo.findOne({
            where: { userId },
            relations: { transactions: true },
            order: {
                createdAt: 'DESC',
                transactions: {
                    transactionDate: 'DESC',
                },
            },
        });

        if (!saving) return null;

        const balance = saving.transactions.reduce((total, trx) => {
            return total + (
                trx.type === TransactionType.DEPOSIT
                    ? Number(trx.amount)
                    : -Number(trx.amount)
            );
        }, 0);

        return {
            ...saving,
            currentBalance: balance,
        };
    }

    // 3. Menambah Transaksi (Setor / Tarik)
    async addTransaction(savingId: number, userId: number, dto: CreateTransactionDto) {
        // Cek kepemilikan
        const saving = await this.savingRepo.findOne({
        where: { id: savingId, userId, status: SavingsStatus.ACTIVE },
        relations: { transactions: true },
        });

        if (!saving) throw new NotFoundException('Tabungan tidak ditemukan atau sudah selesai');

        // Hitung saldo saat ini
        const currentBalance = saving.transactions.reduce((total, trx) => {
        return total + (trx.type === TransactionType.DEPOSIT ? Number(trx.amount) : -Number(trx.amount));
        }, 0);

        // Validasi DEPOSIT (tidak boleh melebihi target)
        if (dto.type === TransactionType.DEPOSIT) {
        const newBalance = currentBalance + dto.amount;
        if (newBalance > Number(saving.targetAmount)) {
            const remaining = Number(saving.targetAmount) - currentBalance;
            throw new BadRequestException(`Setoran melebihi target. Sisa yang bisa disetor: ${remaining}`);
        }
        }

        // Validasi WITHDRAWAL (saldo harus cukup)
        if (dto.type === TransactionType.WITHDRAWAL) {
        if (dto.amount > currentBalance) {
            throw new BadRequestException(`Saldo tidak mencukupi. Saldo saat ini: ${currentBalance}`);
        }
        }

        // Simpan transaksi
        const trx = this.trxRepo.create({
        savingId,
        type: dto.type,
        amount: dto.amount,
        note: dto.note,
        transactionDate: dto.transactionDate ? new Date(dto.transactionDate) : new Date(),
        });

        return this.trxRepo.save(trx);
    }

    // 4. Menyelesaikan Target Tabungan
    async completeSaving(savingId: number, userId: number) {
        const saving = await this.savingRepo.findOne({
            where: {
                id: savingId,
                userId,
                status: SavingsStatus.ACTIVE,
            },
            relations: { transactions: true },
        });

        if (!saving) {
            throw new NotFoundException('Tabungan aktif tidak ditemukan');
        }

        const currentBalance = saving.transactions.reduce((total, trx) => {
            return total + (
                trx.type === TransactionType.DEPOSIT
                    ? Number(trx.amount)
                    : -Number(trx.amount)
            );
        }, 0);

        if (currentBalance < Number(saving.targetAmount)) {
            throw new BadRequestException(
                'Saldo tabungan belum mencapai target.',
            );
        }

        saving.status = SavingsStatus.COMPLETED;

        return this.savingRepo.save(saving);
    }

    async updateSaving(
        savingId: number,
        userId: number,
        dto: CreateSavingDto,
    ) {
        const saving = await this.savingRepo.findOne({
            where: {
                id: savingId,
                userId,
                status: SavingsStatus.ACTIVE,
            },
            relations: { transactions: true },
        });

        if (!saving) {
            throw new NotFoundException('Tabungan aktif tidak ditemukan');
        }

        const currentBalance = saving.transactions.reduce((total, trx) => {
            return total + (
                trx.type === TransactionType.DEPOSIT
                    ? Number(trx.amount)
                    : -Number(trx.amount)
            );
        }, 0);

        if (dto.targetAmount < currentBalance) {
            throw new BadRequestException(
                'Target baru tidak boleh lebih kecil dari saldo tabungan saat ini.',
            );
        }

        saving.targetAmount = dto.targetAmount;
        saving.targetDate = new Date(dto.targetDate);

        return this.savingRepo.save(saving);
    }
}