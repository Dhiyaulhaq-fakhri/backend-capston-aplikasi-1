import { Controller, Post, Body, Param, ParseIntPipe, UseGuards, Get, Req } from '@nestjs/common';
import { ShipmentsService } from './shipments.service.js';
import { CreateShipmentDto } from './dto/create-shipment.dto.js';
import { CreateTrackingDto } from './dto/create-tracking.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';

@Controller('shipments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Post()
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  async create(@Body() dto: CreateShipmentDto) {
    const data = await this.shipmentsService.create(dto);
    return ApiResponse.created(data, 'Shipment berhasil dibuat');
  }

  @Post(':id/trackings')
  @Roles(UserRole.FARMER, UserRole.ADMIN)
  async addTracking(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateTrackingDto,
  ) {
    const data = await this.shipmentsService.addTracking(id, dto);
    return ApiResponse.created(data, 'Tracking berhasil ditambahkan');
  }

  // Lihat shipment berdasarkan order (Customer)
  @Get('order/:orderId')
  @Roles(UserRole.CUSTOMER)
  async findByOrder(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.shipmentsService.findByOrder(orderId, req.user.id);
    return ApiResponse.ok(data, 'Detail pengiriman');
  }

  // Lihat semua shipment (Admin)
  @Get('admin/all')
  @Roles(UserRole.ADMIN)
  async findAllForAdmin() {
    const data = await this.shipmentsService.findAllForAdmin();
    return ApiResponse.ok(data, 'Semua pengiriman');
  }
}