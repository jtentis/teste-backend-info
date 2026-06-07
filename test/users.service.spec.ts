import { ConflictException } from '@nestjs/common';

import { CreateUserDto } from '../src/users/dto/create-user.dto';
import { UpdateUserDto } from '../src/users/dto/update-user.dto';
import { User } from '../src/users/user.entity';
import { UsersService } from '../src/users/users.service';

type FakeUsersRepository = {
  create: jest.Mock;
  find: jest.Mock;
  findOne: jest.Mock;
  save: jest.Mock;
};

describe('UsersService', () => {
  function duplicateSqlServerError(constraint: string): Error {
    return Object.assign(
      new Error(
        `Violation of UNIQUE KEY constraint '${constraint}'. Cannot insert duplicate key.`,
      ),
      { number: 2627 },
    );
  }

  function user(overrides: Partial<User> = {}): User {
    return {
      id: 'user-id',
      nickname: 'aivacol',
      name: 'Aivacol Admin',
      email: 'admin@aivacol.test',
      password_hash: 'hashed-password',
      created_at: new Date('2026-06-05T00:00:00.000Z'),
      updated_at: new Date('2026-06-05T00:00:00.000Z'),
      deleted_at: null,
      created_by: null,
      ...overrides,
    };
  }

  function repository(
    overrides: Partial<FakeUsersRepository> = {},
  ): FakeUsersRepository {
    return {
      create: jest.fn((partial: Partial<User>) => user(partial)),
      find: jest.fn(async () => []),
      findOne: jest.fn(async () => null),
      save: jest.fn(async (entity: User) => entity),
      ...overrides,
    };
  }

  it('rejects duplicate active email with conflict', async () => {
    const repo = repository({
      findOne: jest.fn(async () => user({ email: 'admin@aivacol.test' })),
    });
    const service = new UsersService(repo as never);

    const createUserDto: CreateUserDto = {
      nickname: 'admin',
      name: 'Admin User',
      email: 'admin@aivacol.test',
      password: 'change-me',
    };

    await expect(service.create(createUserDto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('maps SQL Server duplicate email save errors to conflict on create', async () => {
    const repo = repository({
      save: jest.fn(async () => {
        throw duplicateSqlServerError('UQ_users_email');
      }),
    });
    const service = new UsersService(repo as never);

    const createUserDto: CreateUserDto = {
      nickname: 'admin',
      name: 'Admin User',
      email: 'admin@aivacol.test',
      password: 'change-me',
    };

    await expect(service.create(createUserDto)).rejects.toMatchObject({
      constructor: ConflictException,
      message: 'Active email already exists',
    });
  });

  it('maps SQL Server duplicate nickname save errors to conflict on update', async () => {
    const repo = repository({
      findOne: jest
        .fn()
        .mockResolvedValueOnce(user())
        .mockResolvedValueOnce(null),
      save: jest.fn(async () => {
        throw duplicateSqlServerError('UQ_users_nickname');
      }),
    });
    const service = new UsersService(repo as never);

    const updateUserDto: UpdateUserDto = {
      nickname: 'existing-admin',
    };

    await expect(service.update('user-id', updateUserDto)).rejects.toMatchObject(
      {
        constructor: ConflictException,
        message: 'Active nickname already exists',
      },
    );
  });
});
