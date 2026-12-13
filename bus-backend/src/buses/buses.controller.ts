import { Controller, Post, UseGuards,Body,Delete,Param, Get ,ParseIntPipe, Patch} from '@nestjs/common';
import { Can } from '@nestjs/authorization';

import { MemberThrottlerGuard } from '../common/guards/member-throttler.guard';
import { AccessPolicy} from '../common/policy/policy.policy';
import { BusesService } from './buses.service';
import { CreateBusDto } from './dto/create-bus.dto';



UseGuards(MemberThrottlerGuard) // runs after login check, so it knows the role: members limited, admin not.
@Controller('buses')
export class BusesController {
  constructor(private readonly busesService: BusesService) {}

  @Post()
  @Can(AccessPolicy, 'manage') // admin only
  create(@Body() body: CreateBusDto) {
    return this.busesService.create(body);
  }
  @Get()
  @Can(AccessPolicy, 'read')
  findAll() {
    return this.busesService.findAll();
  }
  @Get(':id')
  @Can(AccessPolicy, 'read')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.busesService.findOne(id);
  }
  @Patch(':id')
  @Can(AccessPolicy, 'manage') // admin only
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateBusDto,
  ) {
    return this.busesService.update(id, body);
  }
  @Delete(':id')
  @Can(AccessPolicy, 'manage') // admin only
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.busesService.remove(id);
  }
}
