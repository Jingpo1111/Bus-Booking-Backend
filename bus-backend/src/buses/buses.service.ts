import {
    Injectable , 
    ConflictException,
    NotFoundException
} from '@nestjs/common';
import {CreateBusDto} from './dto/create-bus.dto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';


@Injectable()
export class BusesService {
  constructor(private readonly prisma: PrismaService) {}
    create(dto: CreateBusDto) {
    return this.run(()=>
      this.prisma.bus.create({
        data: { plateNumber: dto.plateNumber, type: dto.type, totalSeats: dto.totalSeats },
      }),
    );
  }
  
  findAll() {
    return this.prisma.bus.findMany({ orderBy: { id: 'asc' } });
  }
  async findOne(id: number) {
    const bus =await this.prisma.bus.findUnique({ where: { id } });
    if (!bus) throw new NotFoundException(`Bus ${id} not found`);
    return bus;
  }

  update(id:number,dto:CreateBusDto){
    return this.run(
      ()=>
        this.prisma.bus.update({
          where: { id },
          data: { plateNumber: dto.plateNumber, type: dto.type, totalSeats: dto.totalSeats },
        }),
      id,
    );
  }

  remove(id:number){
    return this.run(() => this.prisma.bus.delete({ where: { id } }), id);
  }

  private async run<T>(action: () => Promise<T>, id?: number): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Bus plate number already exists');
        }
        if (error.code === 'P2025') {
          throw new NotFoundException(`Bus ${id} not found`);
        }
      }
      throw error;
    }
  } 





}


