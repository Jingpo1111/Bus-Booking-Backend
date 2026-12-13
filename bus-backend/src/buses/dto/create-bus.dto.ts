import {IsString,IsNotEmpty,IsInt} from 'class-validator';

export class CreateBusDto {
  @IsString()
  @IsNotEmpty()
  plateNumber: string;

  @IsString()
  @IsNotEmpty()
  type: string;

  @IsInt()
  @IsNotEmpty()
  totalSeats: number;
}
