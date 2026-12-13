import { Injectable ,ConflictException,NotFoundException} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { CreateTripDto } from './dto/create-trip.dto';
import { UpdateTripDto } from './dto/update-trip.dto';  
@Injectable()
export class TripService {
    constructor(private readonly prisma: PrismaService) {}
        create(dto: CreateTripDto) {
        return this.run(()=>
          this.prisma.trip.create({
            data: { departureAt: dto.departureAt, arrivalAt: dto.arrivalAt, price: dto.price, routeId: dto.routeId, busId: dto.busId },
          }),
        );
      }
      
      findAll() {
        return this.prisma.trip.findMany({ orderBy: { id: 'asc' } });

      }
        async findOne(id: number) {
        const trip =await this.prisma.trip.findUnique({ where: { id } });
        if (!trip) throw new NotFoundException(`Trip ${id} not found`);
        return trip;
      }

      update(id:number,dto:UpdateTripDto){
        return this.run(
          ()=>
            this.prisma.trip.update({
              where: { id },
              data: { departureAt: dto.departureAt, arrivalAt: dto.arrivalAt, price: dto.price },
            }),
          id,
        );
      }

      remove(id:number){
        return this.run(() => this.prisma.trip.delete({ where: { id } }), id);
      }

      private async run<T>(action: () => Promise<T>, id?: number): Promise<T> {
        try {
          return await action();
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === 'P2002') {
              throw new ConflictException('Trip already exists');
            }
            if (error.code ===  'P2025') {
              throw new NotFoundException(`Trip ${id} not found`);
            }
          }
          throw error;  
        }
}}