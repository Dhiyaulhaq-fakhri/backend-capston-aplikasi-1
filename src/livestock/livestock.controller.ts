import { 
    Controller, Post, Body, UseGuards, Req, 
    UploadedFiles, UseInterceptors, 
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Delete,
    Query
} from '@nestjs/common';
import { FileFieldsInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { LivestockService } from './livestock.service.js';
import { CreateLivestockDto } from './dto/create-livestock.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';
import { UpdateLivestockDto } from './dto/update-livestock.dto.js';
import { VerifyLivestockDto } from './dto/verify-livestock.dto.js';
import { LivestockStatus } from './entities/livestock.entity.js';

@Controller('livestock')
export class LivestockController {
    constructor(private readonly livestockService: LivestockService) {}

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.FARMER)
    @UseInterceptors(
    FileFieldsInterceptor([
        { name: 'images', maxCount: 5 },
        { name: 'verificationImages', maxCount: 5 },
    ]),
    )
    async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateLivestockDto,
    @UploadedFiles()
    files: {
        images?: Express.Multer.File[];
        verificationImages?: Express.Multer.File[];
    },
    ) {
    const data = await this.livestockService.create(req.user.id, dto, files);
    return ApiResponse.created(data, 'Ternak berhasil ditambahkan, menunggu verifikasi');
    }

    @Get()
    async findAll() {
        const data = await this.livestockService.findAll();
        return ApiResponse.ok(data, 'Daftar katalog ternak');
    }

    @Get('admin/pending')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async findPendingVerification() {
    const data = await this.livestockService.findPendingVerification();
    return ApiResponse.ok(data, 'Daftar ternak menunggu verifikasi');
    }

    @Patch('admin/:id/verify')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async verifyLivestock(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VerifyLivestockDto,
    ) {
    const data = await this.livestockService.verifyLivestock(id, dto);
    return ApiResponse.ok(
        data,
        dto.isApproved ? 'Ternak disetujui dan tampil di katalog' : 'Ternak ditolak',
    );
    }

    @Get(':id')
    async findOne(@Param('id', ParseIntPipe) id: number) {
        const data = await this.livestockService.findOne(id);
        return ApiResponse.ok(data, 'Detail ternak');
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.FARMER)
    async update(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: AuthenticatedRequest,
        @Body() dto: UpdateLivestockDto,
    ) {
        const data = await this.livestockService.update(id, req.user.id, dto);
        return ApiResponse.ok(data, 'Ternak berhasil diupdate');
    }

    @Delete(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.FARMER)
    async remove(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: AuthenticatedRequest,
    ) {
        await this.livestockService.remove(id, req.user.id);
        return ApiResponse.ok(null, 'Ternak berhasil dihapus');
    }

    @Get('admin/all')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles(UserRole.ADMIN)
    async findAllForAdmin(@Query('status') status?: LivestockStatus) {
    const data = await this.livestockService.findAllForAdmin(status);
    return ApiResponse.ok(data, 'Semua ternak (admin)');
    }
}