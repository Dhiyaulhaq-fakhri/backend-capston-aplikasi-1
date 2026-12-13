import { Controller, Get, Query, ParseIntPipe } from '@nestjs/common';
import { IslamicEventsService } from './islamicsevents.service.js';
import { ApiResponse } from '../common/dto/api-response.dto.js';

@Controller('islamic-events')
export class IslamicEventsController {
    constructor(private readonly eventsService: IslamicEventsService) {}

    @Get()
    async getEvents(@Query('year', ParseIntPipe) year: number) {
        const data = await this.eventsService.getEventsByYear(year);
        return ApiResponse.ok(data, `Daftar hari besar Islam tahun ${year}`);
    }
}