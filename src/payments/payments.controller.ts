import {
  Controller,
  Post,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
  Body,
  Get,
  Query,
} from '@nestjs/common';

import { PaymentsService } from './payments.service.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';
import { PaymentStatus } from './entities/payment.entity.js';

@Controller('payments')
export class PaymentsController {
    constructor(private readonly paymentsService: PaymentsService) {}

        // Notifikasi dari Midtrans - tidak memakai JWT.
    @Post('notification')
    async notification(@Body() body: any) {
        const data = await this.paymentsService.handleNotification(body);

        return {
        status: 'success',
        message: data.message,
        };
    }

    @Get('admin/all')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async findAllForAdmin(@Query('status') status?: PaymentStatus) {
    const data = await this.paymentsService.findAllForAdmin(status);
    return ApiResponse.ok(data, 'Semua pembayaran (admin)');
    }

    // Membuat pembayaran - wajib login.
    @Post(':orderId')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.CUSTOMER)
    async createPayment(
        @Param('orderId', ParseIntPipe) orderId: number,
        @Req() req: AuthenticatedRequest,
    ) {
        const data = await this.paymentsService.createPayment(orderId, req.user.id);

        return ApiResponse.created(data, 'Token pembayaran berhasil dibuat');
    }
}
