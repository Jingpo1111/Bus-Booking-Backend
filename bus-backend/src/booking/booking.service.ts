import { Injectable ,ConflictException,NotFoundException} from '@nestjs/common';
import {CreateBookingDto} from './dto/create-booking.dto';
import {PrismaService} from '../prisma/prisma.service';
import {Prisma} from '../generated/prisma/client';

@Injectable()
export class BookingService {
    constructor (private readonly prisma: PrismaService) {}
    create(dto: CreateBookingDto) {
    return this.run(()=>
      this.prisma.booking.create({
        data: { userId: dto.userId, tripId: dto.tripId, seatNumber: dto.seatNumber },
      }),
    );
  }

    findAll() {
        return this.prisma.booking.findMany({ orderBy: { id: 'asc' } });
        }

    async findOne(id: number) {
    const booking= await this.prisma.booking.findUnique({where:{id}});
    if(!booking) throw new NotFoundException(`Booking ${id} not found`);
    return booking;

    }


    remove(id:number){
        return this.run(()=> this.prisma.booking.delete({where:{id}}),id);
    }


    private async run<T>(action: ()=>Promise<T> , id?: number): Promise<T> {
        try{
            return await action();
        }catch(error){
            if (error instanceof Prisma.PrismaClientKnownRequestError){
                if(error.code == 'P2002'){
                    throw new ConflictException('Booking already exists');

            }if (error.code === 'P2025'){
                throw new ConflictException(`Booking ${id} not found`);
            }

        }
        throw error;
        }
    }
}