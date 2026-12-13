import { IsInt, IsDateString, Min} from 'class-validator';
export class UpdateTripDto {
  
    @IsDateString()
    departureAt: string;
    @IsDateString()
    arrivalAt: string;
    @IsInt()
    @Min(0)
    price: number;
}
