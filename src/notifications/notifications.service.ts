import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';

import {
  Notification,
  NotificationStatus,
} from './entities/notification.entity.js';

import { CreateReminderDto } from './dto/create-reminder.dto.js';

@Injectable()
export class NotificationsService {
    constructor(
        @InjectRepository(Notification)
        private readonly notificationRepo: Repository<Notification>,
    ) {}      

    // Membuat pengingat kalender.
    async createReminder(userId: number, dto: CreateReminderDto) {
        const scheduledAt = new Date(dto.scheduledAt);

        if (Number.isNaN(scheduledAt.getTime())) {
            throw new BadRequestException('Waktu pengingat tidak valid');
        }

        if (scheduledAt <= new Date()) {
            throw new BadRequestException(
                'Waktu pengingat harus berada di masa depan',
            );
        }

        const reminder = this.notificationRepo.create({
            userId,
            title: dto.title,
            message: dto.message,
            referenceDate: dto.referenceDate ?? null,
            scheduledAt,
            status: NotificationStatus.PENDING,
        });

        return this.notificationRepo.save(reminder);
    }

    // Mengambil notifikasi milik pengguna.
    async findAll(userId: number) {
        return this.notificationRepo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        });
    }

    // Menandai satu notifikasi sebagai sudah dibaca.
    async markAsRead(userId: number, id: number) {
        const notification = await this.notificationRepo.findOne({
        where: { id, userId },
        });

        if (!notification) {
        throw new NotFoundException('Notifikasi tidak ditemukan');
        }

        notification.status = NotificationStatus.READ;

        return this.notificationRepo.save(notification);
    }

    // Menandai semua notifikasi sebagai sudah dibaca.
    async markAllAsRead(userId: number) {
        await this.notificationRepo.update(
        {
            userId,
            status: NotificationStatus.UNREAD,
        },
        {
            status: NotificationStatus.READ,
        },
        );

        return { message: 'Semua notifikasi telah dibaca' };
    }

    // Menghapus satu notifikasi.
    async remove(userId: number, id: number) {
        const result = await this.notificationRepo.delete({
        id,
        userId,
        });

        if (!result.affected) {
        throw new NotFoundException('Notifikasi tidak ditemukan');
        }

        return { message: 'Notifikasi berhasil dihapus' };
    }

    // Menghapus seluruh notifikasi pengguna.
    async removeAll(userId: number) {
        await this.notificationRepo.delete({ userId });

        return { message: 'Semua notifikasi berhasil dihapus' };
    }

    // Memeriksa pengingat setiap satu menit.
    @Cron(CronExpression.EVERY_MINUTE)
    async activateDueReminders() {
        const now = new Date();

        const reminders = await this.notificationRepo.find({
        where: {
            status: NotificationStatus.PENDING,
            scheduledAt: LessThanOrEqual(now),
        },
        });

        if (reminders.length === 0) return;

        for (const reminder of reminders) {
        reminder.status = NotificationStatus.UNREAD;
        reminder.deliveredAt = now;
        }

        await this.notificationRepo.save(reminders);
    }
}