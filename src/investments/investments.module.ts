import { Module } from '@nestjs/common';
import { InvestmentsService } from './investments.service.js';
import { InvestmentsController } from './investments.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvestmentProject } from './entities/investment-project.entity.js';
import { Investment } from './entities/investment.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([InvestmentProject, Investment, FarmerProfile])],
  controllers: [InvestmentsController],
  providers: [InvestmentsService],
})
export class InvestmentsModule {}
