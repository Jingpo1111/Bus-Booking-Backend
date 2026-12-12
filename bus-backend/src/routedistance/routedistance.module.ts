import { Module } from '@nestjs/common';
import { RoutedistanceController } from './routedistance.controller';
import { RoutedistancePolicy } from './routedistance.policy';
import { RoutedistanceService } from './routedistance.service';

@Module({
  controllers: [RoutedistanceController],
  providers: [RoutedistanceService, RoutedistancePolicy],
})
export class RoutedistanceModule {}
