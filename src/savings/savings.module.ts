import { Module } from '@nestjs/common';
import { SavingsController } from './savings.controller.js';
import { SavingsService } from './savings.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Saving } from './entities/saving.entity.js';
import { SavingsTransaction } from './entities/savings-transaction.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Saving, SavingsTransaction])],
  controllers: [SavingsController],
  providers: [SavingsService]
})
export class SavingsModule {}
