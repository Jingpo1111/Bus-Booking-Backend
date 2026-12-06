import { Transform } from 'class-transformer';
import { trim } from '../../common/utils/transforms';
import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';

export class CreateRoutedistanceDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  routeName: string;

  /** Distance of the route (the unit is your choice, e.g. km). */
  @IsInt()
  @Min(1)
  distance: number;
}
