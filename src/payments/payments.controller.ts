import { Controller, Post, Param, ParseIntPipe, UseGuards, Req } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
    constructor(private readonly paymentsService: PaymentsService) {}

    @Post(':orderId')
    @Roles(UserRole.CUSTOMER)
    async createPayment(
        @Param('orderId', ParseIntPipe) orderId: number,
        @Req() req: AuthenticatedRequest,
    ) {
        const data = await this.paymentsService.createPayment(orderId, req.user.id);
        return ApiResponse.created(data, 'Token pembayaran berhasil dibuat');
    }
}