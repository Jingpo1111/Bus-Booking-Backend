import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/utils/transforms';

export class UpdateRoutedistanceDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  routeName?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  distance?: number;
}
