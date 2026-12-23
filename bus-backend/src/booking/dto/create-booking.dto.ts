import { IsInt,  Min} from 'class-validator';
export class CreateBookingDto {
    @IsInt()
    @Min(1)
    userId: number;
    @IsInt()
    @Min(1)
    tripId: number;
    @IsInt()
    @Min(1)
    seatNumber: number;
}