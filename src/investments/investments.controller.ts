import { Controller, Get, Post, Body, Param, ParseIntPipe, UseGuards, Req } from '@nestjs/common';
import { InvestmentsService } from './investments.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';
import { CreateInvestmentDto } from './dto/create-investment.dto.js';

@Controller('investments')
export class InvestmentsController {
  constructor(private readonly investmentsService: InvestmentsService) {}

  // Endpoint PUBLIK: Melihat daftar proyek yang butuh modal
  @Get('projects')
  async findAllProjects() {
    const data = await this.investmentsService.findAllProjects();
    return ApiResponse.ok(data, 'Daftar proyek investasi');
  }

  // Endpoint PUBLIK: Melihat detail proyek
  @Get('projects/:id')
  async findOneProject(@Param('id', ParseIntPipe) id: number) {
    const data = await this.investmentsService.findOneProject(id);
    return ApiResponse.ok(data, 'Detail proyek investasi');
  }

  // Endpoint FARMER: Melihat proyek miliknya sendiri
  @Get('my-projects')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.FARMER)
  async findMyProjects(@Req() req: AuthenticatedRequest) {
    const data = await this.investmentsService.findMyProjects(req.user.id);
    return ApiResponse.ok(data, 'Proyek investasi saya');
  }

  // Endpoint FARMER: Membuat proyek baru
  @Post('projects')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.FARMER)
  async createProject(@Req() req: AuthenticatedRequest, @Body() dto: CreateProjectDto) {
    const data = await this.investmentsService.createProject(req.user.id, dto);
    return ApiResponse.created(data, 'Proyek investasi berhasil dibuat');
  }

  // Di dalam class InvestmentsController, tambahkan:
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER) // Investor adalah Customer
  async createInvestment(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateInvestmentDto,
  ) {
    const data = await this.investmentsService.createInvestment(req.user.id, dto);
    return ApiResponse.created(data, 'Investasi berhasil dilakukan');
  }
}