import { ApiProperty } from '@nestjs/swagger';

import { User } from '../user.entity';

export class UserResponseDto {
  @ApiProperty({ example: '7f7d6d5b-2267-45c6-a862-60f5364a8b66' })
  id!: string;

  @ApiProperty({ example: 'aivacol' })
  nickname!: string;

  @ApiProperty({ example: 'Aivacol Admin' })
  name!: string;

  @ApiProperty({ example: 'admin@aivacol.com.br' })
  email!: string;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  created_at!: Date;

  @ApiProperty({ example: '2026-06-05T12:00:00.000Z' })
  updated_at!: Date;

  @ApiProperty({ example: null, nullable: true })
  deleted_at!: Date | null;

  @ApiProperty({ example: null, nullable: true })
  created_by!: string | null;

  static fromEntity(user: User): UserResponseDto {
    return {
      id: user.id,
      nickname: user.nickname,
      name: user.name,
      email: user.email,
      created_at: user.created_at,
      updated_at: user.updated_at,
      deleted_at: user.deleted_at,
      created_by: user.created_by,
    };
  }
}
