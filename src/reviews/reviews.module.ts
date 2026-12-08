import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from '../orders/entities/order.entity.js';
import { FarmerProfile } from '../users/entities/farmer-profile.entity.js';
import { Review } from './entities/review.entity.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';

@Module({
    imports: [TypeOrmModule.forFeature([Review, Order, FarmerProfile])],
    controllers: [ReviewsController],
    providers: [ReviewsService],
})
export class ReviewsModule {}
