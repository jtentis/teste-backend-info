import { ApiProperty } from '@nestjs/swagger';

import { Brand } from '../brand.entity';

export class BrandResponseDto {
  @ApiProperty({ example: 'd79a6ca1-a2bd-4d4e-996b-a9539e52f926' })
  id!: string;

  @ApiProperty({ example: 'Volvo' })
  name!: string;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  created_at!: Date;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  updated_at!: Date;

  @ApiProperty({ example: null, nullable: true })
  deleted_at!: Date | null;

  @ApiProperty({ example: '7f7d6d5b-2267-45c6-a862-60f5364a8b66' })
  created_by!: string | null;

  static fromEntity(brand: Brand): BrandResponseDto {
    return {
      id: brand.id,
      name: brand.name,
      created_at: brand.created_at,
      updated_at: brand.updated_at,
      deleted_at: brand.deleted_at,
      created_by: brand.created_by,
    };
  }
}
