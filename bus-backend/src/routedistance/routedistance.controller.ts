import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateRoutedistanceDto } from './dto/create-routedistance.dto';
import { UpdateRoutedistanceDto } from './dto/update-routedistance.dto';
import { RoutedistanceService } from './routedistance.service';

@Controller('routedistance')
export class RoutedistanceController {
  constructor(private readonly routes: RoutedistanceService) {}

  @Post()
  create(@Body() body: CreateRoutedistanceDto) {
    return this.routes.create(body);
  }

  @Get()
  findAll() {
    return this.routes.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.routes.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateRoutedistanceDto,
  ) {
    return this.routes.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.routes.remove(id);
  }
}
