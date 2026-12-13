import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { NotificationsService } from './notifications.service.js';
import { CreateReminderDto } from './dto/create-reminder.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
    constructor(
        private readonly notificationsService: NotificationsService,
    ) {}

    @Post('reminders')
    async createReminder(
        @Req() req: AuthenticatedRequest,
        @Body() dto: CreateReminderDto,
    ) {
        const data = await this.notificationsService.createReminder(
        req.user.id,
        dto,
        );

        return ApiResponse.created(data, 'Pengingat berhasil dibuat');
    }

    @Get()
    async findAll(@Req() req: AuthenticatedRequest) {
        const data = await this.notificationsService.findAll(req.user.id);

        return ApiResponse.ok(data, 'Daftar notifikasi');
    }

    @Patch('read-all')
    async markAllAsRead(@Req() req: AuthenticatedRequest) {
        const data = await this.notificationsService.markAllAsRead(
        req.user.id,
        );

        return ApiResponse.ok(data, 'Semua notifikasi telah dibaca');
    }

    @Patch(':id/read')
    async markAsRead(
        @Req() req: AuthenticatedRequest,
        @Param('id', ParseIntPipe) id: number,
    ) {
        const data = await this.notificationsService.markAsRead(
        req.user.id,
        id,
        );

        return ApiResponse.ok(data, 'Notifikasi telah dibaca');
    }

    @Delete(':id')
    async remove(
        @Req() req: AuthenticatedRequest,
        @Param('id', ParseIntPipe) id: number,
    ) {
        const data = await this.notificationsService.remove(
        req.user.id,
        id,
        );

        return ApiResponse.ok(data, 'Notifikasi berhasil dihapus');
    }

    @Delete()
    async removeAll(@Req() req: AuthenticatedRequest) {
        const data = await this.notificationsService.removeAll(
        req.user.id,
        );

        return ApiResponse.ok(data, 'Semua notifikasi berhasil dihapus');
    }
}