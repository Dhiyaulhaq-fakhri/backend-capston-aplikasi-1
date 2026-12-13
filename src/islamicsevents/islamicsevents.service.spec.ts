import { Test, TestingModule } from '@nestjs/testing';
import { IslamicEventsService } from './islamicsevents.service.js';

describe('IslamicseventsService', () => {
  let service: IslamicEventsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [IslamicEventsService],
    }).compile();

    service = module.get<IslamicEventsService>(IslamicEventsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
