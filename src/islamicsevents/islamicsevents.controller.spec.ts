import { Test, TestingModule } from '@nestjs/testing';
import { IslamicEventsController } from './islamicsevents.controller.js';

describe('IslamicseventsController', () => {
  let controller: IslamicEventsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IslamicEventsController],
    }).compile();

    controller = module.get<IslamicEventsController>(IslamicEventsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
