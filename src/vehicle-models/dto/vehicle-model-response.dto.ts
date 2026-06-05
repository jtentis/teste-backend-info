import { ApiProperty } from '@nestjs/swagger';

import { VehicleModel } from '../vehicle-model.entity';

export class VehicleModelBrandSummaryDto {
  @ApiProperty({ example: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926' })
  id!: string;

  @ApiProperty({ example: 'Volvo' })
  name!: string;
}

export class VehicleModelResponseDto {
  @ApiProperty({ example: 'f5c932d4-f924-48f0-8dc2-03be3987dc29' })
  id!: string;

  @ApiProperty({ example: 'FH' })
  name!: string;

  @ApiProperty({ example: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926' })
  brand_id!: string;

  @ApiProperty({ type: VehicleModelBrandSummaryDto })
  brand!: VehicleModelBrandSummaryDto;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  created_at!: Date;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  updated_at!: Date;

  @ApiProperty({ example: null, nullable: true })
  deleted_at!: Date | null;

  @ApiProperty({ example: '7f7d6d5b-2267-45c6-a862-60f5364a8b66' })
  created_by!: string | null;

  static fromEntity(vehicleModel: VehicleModel): VehicleModelResponseDto {
    return {
      id: vehicleModel.id,
      name: vehicleModel.name,
      brand_id: vehicleModel.brand_id,
      brand: {
        id: vehicleModel.brand.id,
        name: vehicleModel.brand.name,
      },
      created_at: vehicleModel.created_at,
      updated_at: vehicleModel.updated_at,
      deleted_at: vehicleModel.deleted_at,
      created_by: vehicleModel.created_by,
    };
  }
}
