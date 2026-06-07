import { CallHandler, ExecutionContext } from '@nestjs/common';
import { of, throwError } from 'rxjs';

import { AuditInterceptor } from '../src/audit/audit.interceptor';
import { AuditStatus } from '../src/audit/audit-event.type';

describe('AuditInterceptor', () => {
  function context(method: string, path: string): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          method,
          route: { path },
          params: { id: 'resource-id' },
          user: {
            id: 'user-id',
            nickname: 'aivacol',
          },
        }),
      }),
    } as ExecutionContext;
  }

  it.each([
    ['POST', '/brands', 'brand.create', 'brand'],
    ['POST', '/vehicle-models', 'vehicle_model.create', 'vehicle_model'],
    ['POST', '/vehicles', 'vehicle.create', 'vehicle'],
  ])(
    'creates one audit event for successful %s %s requests',
    async (method, path, action, resource) => {
      const audit = { record: jest.fn(async () => undefined) };
      const interceptor = new AuditInterceptor(audit as never);
      const next: CallHandler = {
        handle: () => of({ id: 'created-id' }),
      };

      await new Promise<void>((resolve, reject) => {
        interceptor.intercept(context(method, path), next).subscribe({
          complete: resolve,
          error: reject,
        });
      });

      expect(audit.record).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith({
        action,
        actor: {
          id: 'user-id',
          nickname: 'aivacol',
        },
        resource,
        resource_id: 'created-id',
        status: AuditStatus.SUCCESS,
        metadata: {
          method,
          path,
        },
      });
    },
  );

  it('creates failed audit events when write requests fail', async () => {
    const audit = { record: jest.fn(async () => undefined) };
    const interceptor = new AuditInterceptor(audit as never);
    const next: CallHandler = {
      handle: () => throwError(() => new Error('domain failed')),
    };

    await new Promise<void>((resolve) => {
      interceptor.intercept(context('PATCH', '/vehicles/:id'), next).subscribe({
        error: () => resolve(),
      });
    });

    expect(audit.record).toHaveBeenCalledWith({
      action: 'vehicle.update',
      actor: {
        id: 'user-id',
        nickname: 'aivacol',
      },
      resource: 'vehicle',
      resource_id: 'resource-id',
      status: AuditStatus.FAILURE,
      metadata: {
        method: 'PATCH',
        path: '/vehicles/:id',
        error: 'domain failed',
      },
    });
  });

  it('does not break responses when audit write fails', async () => {
    const audit = {
      record: jest.fn(async () => {
        throw new Error('mongo down');
      }),
    };
    const interceptor = new AuditInterceptor(audit as never);
    const next: CallHandler = {
      handle: () => of({ id: 'created-id' }),
    };
    const values: unknown[] = [];

    await new Promise<void>((resolve, reject) => {
      interceptor.intercept(context('POST', '/brands'), next).subscribe({
        next: (value: unknown) => values.push(value),
        complete: resolve,
        error: reject,
      });
    });

    expect(values).toEqual([{ id: 'created-id' }]);
  });
});
