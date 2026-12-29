import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IslamicEvent } from './entities/islamicevent.entity.js';
import { events as getMabimsEvents } from 'mabims-hijri'; // <-- Import library

@Injectable()
export class IslamicEventsService {
    constructor(
        @InjectRepository(IslamicEvent)
        private eventRepo: Repository<IslamicEvent>,
    ) {}

    async getEventsByYear(year: number) {
        // 1. Cek database dulu
        const existingEvents = await this.eventRepo.find({
            where: { year },
            order: { gregorianDate: 'ASC' },
        });

        if (existingEvents.length > 0) {
            return existingEvents;
        }

        // 2. Ambil dari library mabims-hijri (tambahkan await)
        const response = await getMabimsEvents(year, 'gregorian'); // response adalah objek EventsResponse
        const localEvents = response.events || []; // <-- Ambil array dari properti 'events'

        if (!localEvents || localEvents.length === 0) {
            return [];
        }

        // 3. Map data
        const newEvents = localEvents.map((item: any) => ({
            eventName: item.name,
            hijriDate: item.hijri,
            gregorianDate: new Date(item.gregorian),
            year: year,
            source: 'mabims-hijri',
        }));

        // 4. Simpan ke database
        await this.eventRepo.upsert(newEvents, ['year', 'eventName']);

        // 5. Kembalikan data dari database
        return this.eventRepo.find({
            where: { year },
            order: { gregorianDate: 'ASC' },
        });
    }
}