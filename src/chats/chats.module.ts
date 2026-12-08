import { Module } from '@nestjs/common';
import { ChatsController } from './chats.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { ChatsService } from './chats.service.js';
import { Conversation } from './entities/conversation.entity.js';
import { Message } from './entities/message.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Conversation, Message, FarmerProfile])],
  controllers: [ChatsController],
  providers: [ChatsService],
})
export class ChatsModule {}
