import { Module } from '@nestjs/common';
import { IslamicEventsController } from './islamicsevents.controller.js';
import { IslamicEventsService } from './islamicsevents.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IslamicEvent } from './entities/islamicevent.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([IslamicEvent]),],
  controllers: [IslamicEventsController],
  providers: [IslamicEventsService]
})
export class IslamicseventsModule {}
