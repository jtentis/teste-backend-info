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

  it('creates audit events for successful write requests', async () => {
    const audit = { record: jest.fn(async () => undefined) };
    const interceptor = new AuditInterceptor(audit as never);
    const next: CallHandler = {
      handle: () => of({ id: 'created-id' }),
    };

    await new Promise<void>((resolve, reject) => {
      interceptor.intercept(context('POST', '/brands'), next).subscribe({
        complete: resolve,
        error: reject,
      });
    });

    expect(audit.record).toHaveBeenCalledWith({
      action: 'brand.create',
      actor: {
        id: 'user-id',
        nickname: 'aivacol',
      },
      resource: 'brand',
      resource_id: 'created-id',
      status: AuditStatus.SUCCESS,
      metadata: {
        method: 'POST',
        path: '/brands',
      },
    });
  });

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
