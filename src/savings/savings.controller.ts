import { Controller, Post, Get, Body, Param, ParseIntPipe, UseGuards, Req, Patch } from '@nestjs/common';
import { SavingsService } from './savings.service.js';
import { CreateSavingDto } from './dto/create-saving.dto.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';

@Controller('savings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER) // Hanya Customer yang punya tabungan
export class SavingsController {
    constructor(private readonly savingsService: SavingsService) {}

    @Post()
    async createSaving(@Req() req: AuthenticatedRequest, @Body() dto: CreateSavingDto) {
        const data = await this.savingsService.createSaving(req.user.id, dto);
        return ApiResponse.created(data, 'Target tabungan berhasil dibuat');
    }

    @Get('me')
    async getMyActiveSaving(@Req() req: AuthenticatedRequest) {
        const data = await this.savingsService.getMyActiveSaving(req.user.id);
        return ApiResponse.ok(data, 'Data tabungan saya');
    }

    @Post(':id/transactions')
    async addTransaction(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: AuthenticatedRequest,
        @Body() dto: CreateTransactionDto,
    ) {
        const data = await this.savingsService.addTransaction(id, req.user.id, dto);
        return ApiResponse.created(data, 'Transaksi berhasil');
    }

    @Patch(':id/complete')
    async completeSaving(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: AuthenticatedRequest,
    ) {
        const data = await this.savingsService.completeSaving(id, req.user.id);
        return ApiResponse.ok(data, 'Target tabungan diselesaikan');
    }

    @Patch(':id')
    async updateSaving(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: AuthenticatedRequest,
        @Body() dto: CreateSavingDto,
    ) {
        const data = await this.savingsService.updateSaving(
            id,
            req.user.id,
            dto,
        );

        return ApiResponse.ok(data, 'Target tabungan berhasil diperbarui');
    }
}