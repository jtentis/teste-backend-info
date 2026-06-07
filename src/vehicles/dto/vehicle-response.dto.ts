import { ApiProperty } from '@nestjs/swagger';

import { Vehicle } from '../vehicle.entity';

export class VehicleBrandSummaryDto {
  @ApiProperty({ example: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926' })
  id!: string;

  @ApiProperty({ example: 'Volvo' })
  name!: string;
}

export class VehicleModelSummaryDto {
  @ApiProperty({ example: 'f5c932d4-f924-48f0-8dc2-03be3987dc29' })
  id!: string;

  @ApiProperty({ example: 'FH' })
  name!: string;

  @ApiProperty({ type: VehicleBrandSummaryDto })
  brand!: VehicleBrandSummaryDto;
}

export class VehicleResponseDto {
  @ApiProperty({ example: 'd96185d5-04e5-46f4-8a83-31552d4ebdc1' })
  id!: string;

  @ApiProperty({ example: 'ABC1D23' })
  license_plate!: string;

  @ApiProperty({ example: '9BWZZZ377VT004251' })
  chassis!: string;

  @ApiProperty({ example: '12345678901' })
  renavam!: string;

  @ApiProperty({ example: 2025 })
  year!: number;

  @ApiProperty({ example: 'f5c932d4-f924-48f0-8dc2-03be3987dc29' })
  model_id!: string;

  @ApiProperty({ type: VehicleModelSummaryDto })
  model!: VehicleModelSummaryDto;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  created_at!: Date;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  updated_at!: Date;

  @ApiProperty({ example: null, nullable: true })
  deleted_at!: Date | null;

  @ApiProperty({ example: '7f7d6d5b-2267-45c6-a862-60f5364a8b66' })
  created_by!: string | null;

  static fromEntity(vehicle: Vehicle): VehicleResponseDto {
    return {
      id: vehicle.id,
      license_plate: vehicle.license_plate,
      chassis: vehicle.chassis,
      renavam: vehicle.renavam,
      year: vehicle.year,
      model_id: vehicle.model_id,
      model: {
        id: vehicle.model.id,
        name: vehicle.model.name,
        brand: {
          id: vehicle.model.brand.id,
          name: vehicle.model.brand.name,
        },
      },
      created_at: vehicle.created_at,
      updated_at: vehicle.updated_at,
      deleted_at: vehicle.deleted_at,
      created_by: vehicle.created_by,
    };
  }
}
