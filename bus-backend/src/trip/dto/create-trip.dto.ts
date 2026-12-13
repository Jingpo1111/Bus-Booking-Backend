import { IsInt, IsDate, Min} from 'class-validator';
import {Type} from 'class-transformer';
export class CreateTripDto {
    @IsInt()
    routeId: number;
    @IsInt()
    busId: number;
    
    @Type(() => Date)
    @IsDate()
    departureAt: string;
    @Type(() => Date)
    @IsDate()
    arrivalAt: string;
    
    @IsInt()
    @Min(0)
    price: number;

 
}
