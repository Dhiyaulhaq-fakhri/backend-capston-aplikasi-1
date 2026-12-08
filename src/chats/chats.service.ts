import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from './entities/conversation.entity.js';
import { Message } from './entities/message.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { CreateMessageDto } from './dto/create-message.dto.js';

@Injectable()
export class ChatsService {
    constructor(
        @InjectRepository(Conversation) private convRepo: Repository<Conversation>,
        @InjectRepository(Message) private msgRepo: Repository<Message>,
        @InjectRepository(FarmerProfile) private farmerRepo: Repository<FarmerProfile>,
    ) {}

    // 1. Memulai Chat (Mencari atau Membuat Conversation Baru)
    async startChat(buyerId: number, farmerId: number) {
        let conversation = await this.convRepo.findOneBy({ buyerId, farmerId });
        
        if (!conversation) {
        conversation = this.convRepo.create({ buyerId, farmerId });
        await this.convRepo.save(conversation);
        }
        
        return conversation;
    }

    // 2. Melihat daftar inbox (percakapan) milik User
    async getMyConversations(userId: number, role: string) {
        if (role === 'farmer') {
        const farmer = await this.farmerRepo.findOneBy({ userId });
        if (!farmer) throw new NotFoundException('Profil peternak tidak ditemukan');
        return this.convRepo.find({
            where: { farmerId: farmer.id },
            relations: { buyer: true },
            order: { updatedAt: 'DESC' },
        });
        }
        // Jika customer
        return this.convRepo.find({
        where: { buyerId: userId },
        relations: { farmer: true },
        order: { updatedAt: 'DESC' },
        });
    }

    // 3. Mengirim Pesan
    async sendMessage(conversationId: number, senderId: number, dto: CreateMessageDto) {
        const conversation = await this.convRepo.findOneBy({ id: conversationId });
        if (!conversation) throw new NotFoundException('Percakapan tidak ditemukan');

        // Validasi: Apakah yang mengirim adalah bagian dari percakapan ini?
        const farmer = await this.farmerRepo.findOneBy({ userId: senderId });
        const isBuyer = conversation.buyerId === senderId;
        const isFarmer = farmer && conversation.farmerId === farmer.id;

        if (!isBuyer && !isFarmer) {
        throw new ForbiddenException('Kamu tidak berhak mengirim pesan di percakapan ini');
        }

        const message = this.msgRepo.create({
        conversationId,
        senderId,
        content: dto.content,
        });
        await this.msgRepo.save(message);

        // Update waktu terakhir percakapan agar naik ke atas di inbox
        await this.convRepo.update(conversationId, { updatedAt: new Date() });

        return message;
    }

    // 4. Melihat isi pesan dalam percakapan
    async getMessages(conversationId: number) {
        return this.msgRepo.find({
        where: { conversationId },
        relations: { sender: true },
        order: { createdAt: 'ASC' }, // Urutkan dari yang terlama
        });
    }
}