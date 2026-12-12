import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { MemberThrottlerGuard } from '../common/guards/member-throttler.guard';
import { RoutedistancePolicy } from './routedistance.policy';
import { CreateRoutedistanceDto } from './dto/create-routedistance.dto';
import { UpdateRoutedistanceDto } from './dto/update-routedistance.dto';
import { RoutedistanceService } from './routedistance.service';

// Runs after the login check, so it knows the role: members limited, admin not.
@UseGuards(MemberThrottlerGuard)
@Controller('routedistance')
export class RoutedistanceController {
  constructor(private readonly routes: RoutedistanceService) {}

  @Post()
  @Can(RoutedistancePolicy, 'manage') // admin only
  create(@Body() body: CreateRoutedistanceDto) {
    return this.routes.create(body);
  }

  @Get()
  @Can(RoutedistancePolicy, 'read')
  findAll() {
    return this.routes.findAll();
  }

  @Get(':id')
  @Can(RoutedistancePolicy, 'read')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.routes.findOne(id);
  }

  @Patch(':id')
  @Can(RoutedistancePolicy, 'manage') // admin only
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateRoutedistanceDto,
  ) {
    return this.routes.update(id, body);
  }

  @Delete(':id')
  @Can(RoutedistancePolicy, 'manage') // admin only
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.routes.remove(id);
  }
}
