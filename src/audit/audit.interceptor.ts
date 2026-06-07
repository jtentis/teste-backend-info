import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, catchError, from, map, mergeMap, of, throwError } from 'rxjs';

import { AuditService } from './audit.service';
import { AuditStatus, CreateAuditEvent } from './audit-event.type';

type AuditRequest = {
  method?: string;
  route?: { path?: string };
  path?: string;
  params?: { id?: string };
  user?: {
    id?: string;
    nickname?: string;
  };
};

type RouteAuditTarget = {
  actionResource: string;
  resource: string;
  operation: 'create' | 'update' | 'delete';
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuditRequest>();
    const target = this.targetFromRequest(request);

    if (!target) {
      return next.handle();
    }

    return next.handle().pipe(
      mergeMap((response: unknown) => {
        const event = this.buildEvent(
          request,
          target,
          AuditStatus.SUCCESS,
          this.resourceIdFromResponse(response, request),
        );

        return from(this.auditService.record(event)).pipe(
          map(() => response),
          catchError(() => of(response)),
        );
      }),
      catchError((error: unknown) => {
        const event = this.buildEvent(
          request,
          target,
          AuditStatus.FAILURE,
          request.params?.id,
          error,
        );

        return from(this.auditService.record(event)).pipe(
          catchError(() => of(undefined)),
          mergeMap(() => throwError(() => error)),
        );
      }),
    );
  }

  private targetFromRequest(request: AuditRequest): RouteAuditTarget | undefined {
    const method = request.method?.toUpperCase();
    const path = request.route?.path ?? request.path ?? '';
    const resource = this.resourceFromPath(path);

    if (!resource) {
      return undefined;
    }

    if (method === 'POST') {
      return { ...resource, operation: 'create' };
    }

    if (method === 'PATCH') {
      return { ...resource, operation: 'update' };
    }

    if (method === 'DELETE') {
      return { ...resource, operation: 'delete' };
    }

    return undefined;
  }

  private resourceFromPath(
    path: string,
  ): Pick<RouteAuditTarget, 'actionResource' | 'resource'> | undefined {
    const firstSegment = path.split('/').filter(Boolean)[0];

    if (firstSegment === 'brands') {
      return { actionResource: 'brand', resource: 'brand' };
    }

    if (firstSegment === 'vehicle-models') {
      return { actionResource: 'vehicle_model', resource: 'vehicle_model' };
    }

    if (firstSegment === 'vehicles') {
      return { actionResource: 'vehicle', resource: 'vehicle' };
    }

    return undefined;
  }

  private buildEvent(
    request: AuditRequest,
    target: RouteAuditTarget,
    status: AuditStatus,
    resourceId?: string,
    error?: unknown,
  ): CreateAuditEvent {
    return {
      action: `${target.actionResource}.${target.operation}`,
      actor: request.user,
      resource: target.resource,
      resource_id: resourceId,
      status,
      metadata: {
        method: request.method?.toUpperCase(),
        path: request.route?.path ?? request.path,
        ...(error
          ? {
              error:
                error instanceof Error ? error.message : 'Request failed',
            }
          : {}),
      },
    };
  }

  private resourceIdFromResponse(
    response: unknown,
    request: AuditRequest,
  ): string | undefined {
    if (typeof response === 'object' && response !== null && 'id' in response) {
      const id = (response as { id?: unknown }).id;
      return typeof id === 'string' ? id : request.params?.id;
    }

    return request.params?.id;
  }
}
