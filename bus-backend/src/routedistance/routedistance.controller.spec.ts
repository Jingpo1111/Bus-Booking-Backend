import { Test } from '@nestjs/testing';
import { RoutedistanceController } from './routedistance.controller';
import { RoutedistanceService } from './routedistance.service';

describe('RoutedistanceController', () => {
  it('should be defined', async () => {
    const module = await Test.createTestingModule({
      controllers: [RoutedistanceController],
      providers: [{ provide: RoutedistanceService, useValue: {} }],
    }).compile();

    expect(module.get(RoutedistanceController)).toBeDefined();
  });
});
