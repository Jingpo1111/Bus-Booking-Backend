import { Body, Controller, UseGuards,Get,Post,Delete,Param ,ParseIntPipe} from '@nestjs/common';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingService } from './booking.service';
import { MemberThrottlerGuard } from '../common/guards/member-throttler.guard';
import { Can } from '@nestjs/authorization';
import { AccessPolicy } from '../common/policy/policy.policy';


@UseGuards(MemberThrottlerGuard)
@Controller('booking')
export class BookingController {

    constructor(private readonly bookingService:BookingService){}
    @Post()
    @Can(AccessPolicy, 'manage')
    create(@Body() body :CreateBookingDto){
        return this.bookingService.create(body);
    }

    @Get()
    @Can(AccessPolicy, 'read')
    findAll(){
        return this.bookingService.findAll();
    }
    @Get(':id')
    @Can(AccessPolicy, 'read')
    findOne(@Param('id',ParseIntPipe)id:number){
        return this.bookingService.findOne(id);
    }

    @Delete(':id')
    @Can(AccessPolicy,'manage')
    remove(@Param('id',ParseIntPipe)id:number){
        return this.bookingService.remove(id);
    }


}
