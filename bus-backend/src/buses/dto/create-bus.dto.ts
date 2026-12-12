import {IsString,IsNotEmpty} from 'class-validator';

export class CreateBusDto {
  @IsString()
  @IsNotEmpty()
  plateNumber: string;

  @IsString()
  type: string;

  @IsString()
  totalSeats: string;
}
