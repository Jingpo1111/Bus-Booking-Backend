import { Module } from '@nestjs/common';
import { RoutedistanceController } from './routedistance.controller';
import { AccessPolicy } from '../common/policy/policy.policy';
import { RoutedistanceService } from './routedistance.service';

@Module({
  controllers: [RoutedistanceController],
  providers: [RoutedistanceService, AccessPolicy],
})
export class RoutedistanceModule {}
