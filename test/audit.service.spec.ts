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

  it('create, update, and delete brand service calls create audit events', async () => {
    const audit = {
      record: jest.fn(async () => undefined),
    };
    const service = new BrandsService(
      new InMemoryBrandsRepository(),
      undefined,
      audit as never,
    );

    const createdBrand = await service.create({ name: 'Volvo' }, currentUser);
    await service.update(createdBrand.id, { name: 'Volvo Trucks' });
    await service.remove(createdBrand.id);

    expect(audit.record).toHaveBeenCalledTimes(3);
    expect(audit.record).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        action: 'brand.create',
        actor: currentUser,
        resource: 'brand',
        resource_id: createdBrand.id,
        status: AuditStatus.SUCCESS,
      }),
    );
    expect(audit.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        action: 'brand.update',
        resource: 'brand',
        resource_id: createdBrand.id,
        status: AuditStatus.SUCCESS,
      }),
    );
    expect(audit.record).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        action: 'brand.delete',
        resource: 'brand',
        resource_id: createdBrand.id,
        status: AuditStatus.SUCCESS,
      }),
    );
  });

  it('audit failures do not break successful domain operation', async () => {
    const audit = {
      record: jest.fn(async () => {
        throw new Error('audit down');
      }),
    };
    const service = new BrandsService(
      new InMemoryBrandsRepository(),
      undefined,
      audit as never,
    );

    await expect(service.create({ name: 'Volvo' }, currentUser)).resolves.toEqual(
      expect.objectContaining({ name: 'Volvo' }),
    );
  });
});
