import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { normalizeLicensePlate } from '../utils/normalize-license-plate';

export const MIN_VEHICLE_YEAR = 1900;
export const MAX_VEHICLE_YEAR = new Date().getFullYear() + 1;

export class CreateVehicleDto {
  @ApiProperty({ example: 'ABC1D23', maxLength: 20 })
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeLicensePlate(value) : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  license_plate!: string;

  @ApiProperty({ example: '9BWZZZ377VT004251', maxLength: 50 })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  chassis!: string;

  @ApiProperty({ example: '12345678901', maxLength: 20 })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  renavam!: string;

  @ApiProperty({
    example: 2025,
    minimum: MIN_VEHICLE_YEAR,
    maximum: MAX_VEHICLE_YEAR,
  })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_VEHICLE_YEAR)
  @Max(MAX_VEHICLE_YEAR)
  year!: number;

  @ApiProperty({ example: 'f5c932d4-f924-48f0-8dc2-03be3987dc29' })
  @IsUUID()
  model_id!: string;
}
