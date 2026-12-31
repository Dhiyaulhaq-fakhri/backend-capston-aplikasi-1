import { Controller, Post, Body, UseGuards, Req, Get, Delete, Param, ParseIntPipe, Query } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';
import { OrderStatus } from './entities/order.entity.js';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles(UserRole.CUSTOMER) // Hanya customer yang bisa checkout
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateOrderDto,
  ) {
    const data = await this.ordersService.create(req.user.id, dto);
    return ApiResponse.created(data, 'Pesanan berhasil dibuat');
  }

  @Get('me')
  @Roles(UserRole.CUSTOMER)
  async findMyOrders(@Req() req: AuthenticatedRequest) {
    const data = await this.ordersService.findMyOrders(req.user.id);
    return ApiResponse.ok(data, 'Riwayat pesanan saya');
  }

  @Get('farmer')
  @Roles(UserRole.FARMER)
  async findFarmerOrders(@Req() req: AuthenticatedRequest) {
    const data = await this.ordersService.findFarmerOrders(req.user.id);
    return ApiResponse.ok(data, 'Pesanan masuk ke toko saya');
  }

  // =========================================================
  // HAPUS ORDER DARI RIWAYAT CUSTOMER
  // =========================================================

  @Delete(':id')
  @Roles(UserRole.CUSTOMER)
  async hideMyOrder(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const data = await this.ordersService.hideMyOrder(
      req.user.id,
      id,
    );

    return ApiResponse.ok(
      data,
      'Pesanan berhasil dihapus dari riwayat',
    );
  }
  
  @Get('admin/all')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async findAllForAdmin(@Query('status') status?: OrderStatus) {
    const data = await this.ordersService.findAllForAdmin(status);
    return ApiResponse.ok(data, 'Semua pesanan (admin)');
  }

  @Post(':id/confirm-delivery')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  async confirmDelivery(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body('code') code: string,
  ) {
    const data = await this.ordersService.confirmDelivery(req.user.id, id, code);
    return ApiResponse.ok(data, 'Pengiriman dikonfirmasi, pesanan selesai');
  }

}