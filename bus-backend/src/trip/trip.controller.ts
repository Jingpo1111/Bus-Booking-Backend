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
import { AccessPolicy  } from '../common/policy/policy.policy';
import { CreateTripDto } from './dto/create-trip.dto';
import { TripService } from './trip.service';
import { UpdateTripDto } from './dto/update-trip.dto';

// Runs after the login check, so it knows the role: members limited, admin not.
@UseGuards(MemberThrottlerGuard)
@Controller('trip')
export class TripController {
    constructor(private readonly tripService: TripService) {}
    @Post()
    @Can(AccessPolicy, 'manage') // admin only
    create(@Body() body: CreateTripDto) {
      return this.tripService.create(body);
    }
  
    @Get()
    @Can(AccessPolicy, 'read')
    findAll() {
      return this.tripService.findAll();
    }
  
    @Get(':id')
    @Can(AccessPolicy, 'read')
    findOne(@Param('id', ParseIntPipe) id: number) {
      return this.tripService.findOne(id);
    }
  
    @Patch(':id')
    @Can(AccessPolicy, 'manage') // admin only
    update(
      @Param('id', ParseIntPipe) id: number,
      @Body() body: UpdateTripDto,
    ) {
      return this.tripService.update(id, body);
    }
  
    @Delete(':id')
    @Can(AccessPolicy, 'manage') // admin only
    remove(@Param('id', ParseIntPipe) id: number) {
      return this.tripService.remove(id);
    }
}
