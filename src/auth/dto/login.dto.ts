import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'aivacol' })
  @IsString()
  @MinLength(2)
  nickname!: string;

  @ApiProperty({ example: 'change-me' })
  @IsString()
  @MinLength(1)
  password!: string;
}
