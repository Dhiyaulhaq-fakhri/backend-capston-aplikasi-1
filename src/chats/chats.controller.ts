import { Controller, Post, Get, Body, Param, ParseIntPipe, UseGuards, Req } from '@nestjs/common';
import { ChatsService } from './chats.service.js';
import { CreateMessageDto } from './dto/create-message.dto.js';
import { JwtAuthGuard } from '../common/strategies/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';
import type { AuthenticatedRequest } from '../common/types/authenticated-request.js';

@Controller('chats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChatsController {
    constructor(private readonly chatsService: ChatsService) {}

    @Post('start')
    async startChat(@Req() req: AuthenticatedRequest, @Body('farmerId') farmerId: number) {
        const data = await this.chatsService.startChat(req.user.id, farmerId);
        return ApiResponse.created(data, 'Percakapan dimulai');
    }

    @Get()
    async getMyConversations(@Req() req: AuthenticatedRequest) {
        const data = await this.chatsService.getMyConversations(req.user.id, req.user.role);
        return ApiResponse.ok(data, 'Daftar percakapan');
    }

    @Post(':id/messages')
    async sendMessage(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: AuthenticatedRequest,
        @Body() dto: CreateMessageDto,
    ) {
        const data = await this.chatsService.sendMessage(id, req.user.id, dto);
        return ApiResponse.created(data, 'Pesan terkirim');
    }

    @Get(':id/messages')
    async getMessages(@Param('id', ParseIntPipe) id: number) {
        const data = await this.chatsService.getMessages(id);
        return ApiResponse.ok(data, 'Isi percakapan');
    }
}