import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'aivacol' })
  @IsString()
  @MinLength(2)
  nickname!: string;

  @ApiProperty({ example: 'Aivacol Admin' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'admin@aivacol.com.br' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'change-me', minLength: 6 })
  @IsString()
  @MinLength(6)
  password!: string;
}
