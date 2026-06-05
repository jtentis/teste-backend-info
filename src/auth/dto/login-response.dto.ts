import { ApiProperty } from '@nestjs/swagger';

import { UserResponseDto } from '../../users/dto/user-response.dto';

export class LoginResponseDto {
  @ApiProperty({
    example:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIifQ.signature',
  })
  access_token!: string;

  @ApiProperty({ example: '1h' })
  expires_in!: string;

  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;
}
