import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { AuditService } from '../audit/audit.service';
import { AuditStatus } from '../audit/audit-event.type';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService?: AuditService,
  ) {}

  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.usersService.findByNickname(loginDto.nickname);

    if (!user) {
      await this.recordFailedLogin(loginDto.nickname);
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(
      loginDto.password,
      user.password_hash,
    );

    if (!passwordMatches) {
      await this.recordFailedLogin(loginDto.nickname);
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: user.id,
      nickname: user.nickname,
      email: user.email,
    };

    const response = {
      access_token: await this.jwtService.signAsync(payload),
      expires_in: this.configService.getOrThrow<string>('JWT_EXPIRES_IN'),
      user: UserResponseDto.fromEntity(user),
    };

    await this.recordSuccessfulLogin(user.id, user.nickname);

    return response;
  }

  private async recordSuccessfulLogin(
    userId: string,
    nickname: string,
  ): Promise<void> {
    try {
      await this.auditService?.record({
        action: 'auth.login',
        actor: { id: userId, nickname },
        resource: 'auth',
        resource_id: userId,
        status: AuditStatus.SUCCESS,
      });
    } catch {
      return undefined;
    }
  }

  private async recordFailedLogin(nickname: string): Promise<void> {
    try {
      await this.auditService?.record({
        action: 'auth.login',
        actor: { nickname },
        resource: 'auth',
        resource_id: nickname,
        status: AuditStatus.FAILURE,
        metadata: { reason: 'invalid_credentials' },
      });
    } catch {
      return undefined;
    }
  }
}
