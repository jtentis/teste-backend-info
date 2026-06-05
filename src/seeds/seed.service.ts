import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { UsersService } from '../users/users.service';

@Injectable()
export class SeedService implements OnModuleInit {
  constructor(
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const existingSeedUser = await this.usersService.findByNickname('aivacol');

    if (existingSeedUser) {
      return;
    }

    await this.usersService.create({
      nickname: 'aivacol',
      name: 'Aivacol Admin',
      email: 'admin@aivacol.com.br',
      password:
        this.configService.get<string>('SEED_USER_PASSWORD') ??
        'test-seed-password',
    });
  }
}
