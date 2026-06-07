import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateVehicleModelDto {
  @ApiProperty({ example: 'FH', maxLength: 120 })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926' })
  @IsUUID()
  brand_id!: string;
}
