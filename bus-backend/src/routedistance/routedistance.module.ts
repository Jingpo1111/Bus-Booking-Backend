import { Module } from '@nestjs/common';
import { RoutedistanceController } from './routedistance.controller';
import { RoutedistanceService } from './routedistance.service';

@Module({
  controllers: [RoutedistanceController],
  providers: [RoutedistanceService],
})
export class RoutedistanceModule {}
