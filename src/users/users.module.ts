import { Module } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  InMemoryUsersRepository,
  USERS_REPOSITORY,
  UsersRepository,
  UsersService,
} from './users.service';
import { User } from './user.entity';
import { UsersController } from './users.controller';

const isTest = process.env.NODE_ENV === 'test';

const usersRepositoryProvider = isTest
  ? {
      provide: USERS_REPOSITORY,
      useClass: InMemoryUsersRepository,
    }
  : {
      provide: USERS_REPOSITORY,
      inject: [getRepositoryToken(User)],
      useFactory: (repository: Repository<User>): UsersRepository =>
        repository as unknown as UsersRepository,
    };

@Module({
  imports: isTest ? [] : [TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [usersRepositoryProvider, UsersService],
  exports: [UsersService],
})
export class UsersModule {}
