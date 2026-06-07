import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { AuditService } from '../src/audit/audit.service';
import { AuditStatus } from '../src/audit/audit-event.type';
import { AuthService } from '../src/auth/auth.service';
import {
  BrandsService,
  InMemoryBrandsRepository,
} from '../src/brands/brands.service';
import { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';

describe('AuditService', () => {
  const currentUser: AuthenticatedUser = {
    id: 'user-id',
    nickname: 'aivacol',
    email: 'admin@aivacol.test',
  };

  function auditModel() {
    const created: unknown[] = [];

    return {
      created,
      create: jest.fn(async (event: unknown) => {
        created.push(event);
        return event;
      }),
    };
  }

  it('stores action, actor, resource, resource id, status, and timestamp', async () => {
    const model = auditModel();
    const service = new AuditService(model as never);

    await service.record({
      action: 'brand.create',
      actor: currentUser,
      resource: 'brand',
      resource_id: 'brand-id',
      status: AuditStatus.SUCCESS,
      metadata: { name: 'Volvo' },
    });

    expect(model.create).toHaveBeenCalledWith({
      actor_user_id: 'user-id',
      actor_nickname: 'aivacol',
      action: 'brand.create',
      resource: 'brand',
      resource_id: 'brand-id',
      status: 'success',
      metadata: { name: 'Volvo' },
      created_at: expect.any(Date),
    });
  });

  it('does not reject when the audit store is unavailable', async () => {
    const model = {
      create: jest.fn(async () => {
        throw new Error('mongo down');
      }),
    };
    const service = new AuditService(model as never);

    await expect(
      service.record({
        action: 'brand.create',
        resource: 'brand',
        resource_id: 'brand-id',
        status: AuditStatus.SUCCESS,
      }),
    ).resolves.toBeUndefined();
  });

  it('failed login creates failed auth audit event', async () => {
    const usersService = {
      findByNickname: jest.fn(async () => null),
    };
    const audit = {
      record: jest.fn(async () => undefined),
    };
    const service = new AuthService(
      usersService as never,
      {} as JwtService,
      {} as ConfigService,
      audit as never,
    );

    await expect(
      service.login({ nickname: 'missing-user', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(audit.record).toHaveBeenCalledWith({
      action: 'auth.login',
      actor: { nickname: 'missing-user' },
      resource: 'auth',
      resource_id: 'missing-user',
      status: AuditStatus.FAILURE,
      metadata: { reason: 'invalid_credentials' },
    });
  });

  it('domain brand mutations do not create direct audit events', async () => {
    const service = new BrandsService(new InMemoryBrandsRepository());
    const createdBrand = await service.create({ name: 'Volvo' }, currentUser);
    await service.update(createdBrand.id, { name: 'Volvo Trucks' });
    await service.remove(createdBrand.id);

    expect(createdBrand).toEqual(expect.objectContaining({ name: 'Volvo' }));
  });
});
