import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { FindOneOptions, IsNull } from 'typeorm';

import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { User } from './user.entity';

export const USERS_REPOSITORY = 'USERS_REPOSITORY';

export interface UsersRepository {
  create(partial: Partial<User>): User;
  find(options?: unknown): Promise<User[]>;
  findOne(options: FindOneOptions<User>): Promise<User | null>;
  save(user: User): Promise<User>;
}

type DatabaseErrorRecord = {
  code?: unknown;
  driverError?: unknown;
  message?: unknown;
  number?: unknown;
};

@Injectable()
export class UsersService {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepository,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<UserResponseDto> {
    await this.ensureUniqueActiveEmail(createUserDto.email);
    await this.ensureUniqueActiveNickname(createUserDto.nickname);

    const user = this.usersRepository.create({
      nickname: createUserDto.nickname,
      name: createUserDto.name,
      email: createUserDto.email,
      password_hash: await bcrypt.hash(createUserDto.password, 10),
      deleted_at: null,
      created_by: null,
    });

    return UserResponseDto.fromEntity(await this.saveUser(user));
  }

  async findAll(): Promise<UserResponseDto[]> {
    const users = await this.usersRepository.find({
      where: { deleted_at: IsNull() },
      order: { nickname: 'ASC' },
    } as never);

    return users.map(UserResponseDto.fromEntity);
  }

  async findByNickname(nickname: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: {
        nickname,
        deleted_at: IsNull(),
      },
    });
  }

  async findOne(id: string): Promise<UserResponseDto> {
    const user = await this.usersRepository.findOne({
      where: { id, deleted_at: IsNull() },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return UserResponseDto.fromEntity(user);
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const user = await this.usersRepository.findOne({
      where: { id, deleted_at: IsNull() },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      await this.ensureUniqueActiveEmail(updateUserDto.email);
      user.email = updateUserDto.email;
    }

    if (
      updateUserDto.nickname &&
      updateUserDto.nickname !== user.nickname
    ) {
      await this.ensureUniqueActiveNickname(updateUserDto.nickname);
      user.nickname = updateUserDto.nickname;
    }

    if (updateUserDto.name) {
      user.name = updateUserDto.name;
    }

    if (updateUserDto.password) {
      user.password_hash = await bcrypt.hash(updateUserDto.password, 10);
    }

    return UserResponseDto.fromEntity(await this.saveUser(user));
  }

  private async saveUser(user: User): Promise<User> {
    try {
      return await this.usersRepository.save(user);
    } catch (error) {
      if (this.isSqlServerUniqueViolation(error)) {
        throw new ConflictException(this.uniqueViolationMessage(error));
      }

      throw error;
    }
  }

  private isSqlServerUniqueViolation(error: unknown): boolean {
    const errorRecord = this.asDatabaseErrorRecord(error);
    const driverErrorRecord = this.asDatabaseErrorRecord(errorRecord?.driverError);
    const numbers = [errorRecord?.number, driverErrorRecord?.number];

    return numbers.some((number) => number === 2601 || number === 2627);
  }

  private uniqueViolationMessage(error: unknown): string {
    const message = this.databaseErrorMessage(error).toLowerCase();

    if (message.includes('nickname')) {
      return 'Active nickname already exists';
    }

    if (message.includes('email')) {
      return 'Active email already exists';
    }

    return 'Active email or nickname already exists';
  }

  private databaseErrorMessage(error: unknown): string {
    const errorRecord = this.asDatabaseErrorRecord(error);
    const driverErrorRecord = this.asDatabaseErrorRecord(errorRecord?.driverError);

    return [errorRecord?.message, driverErrorRecord?.message]
      .filter((message): message is string => typeof message === 'string')
      .join(' ');
  }

  private asDatabaseErrorRecord(
    value: unknown,
  ): DatabaseErrorRecord | undefined {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }

    return value as DatabaseErrorRecord;
  }

  private async ensureUniqueActiveEmail(email: string): Promise<void> {
    const user = await this.usersRepository.findOne({
      where: { email, deleted_at: IsNull() },
    });

    if (user) {
      throw new ConflictException('Active email already exists');
    }
  }

  private async ensureUniqueActiveNickname(nickname: string): Promise<void> {
    const user = await this.usersRepository.findOne({
      where: { nickname, deleted_at: IsNull() },
    });

    if (user) {
      throw new ConflictException('Active nickname already exists');
    }
  }
}

export class InMemoryUsersRepository implements UsersRepository {
  private readonly users = new Map<string, User>();

  create(partial: Partial<User>): User {
    const now = new Date();

    return {
      id: partial.id ?? randomUUID(),
      nickname: partial.nickname ?? '',
      name: partial.name ?? '',
      email: partial.email ?? '',
      password_hash: partial.password_hash ?? '',
      created_at: partial.created_at ?? now,
      updated_at: partial.updated_at ?? now,
      deleted_at: partial.deleted_at ?? null,
      created_by: partial.created_by ?? null,
    };
  }

  async find(): Promise<User[]> {
    return [...this.users.values()]
      .filter((user) => user.deleted_at === null)
      .sort((left, right) => left.nickname.localeCompare(right.nickname));
  }

  async findOne(options: FindOneOptions<User>): Promise<User | null> {
    const where = options.where as Partial<Record<keyof User, unknown>>;

    return (
      [...this.users.values()].find((user) => {
        return Object.entries(where).every(([key, value]) => {
          if (key === 'deleted_at') {
            return user.deleted_at === null;
          }

          return user[key as keyof User] === value;
        });
      }) ?? null
    );
  }

  async save(user: User): Promise<User> {
    user.updated_at = new Date();
    this.users.set(user.id, user);
    return user;
  }
}
