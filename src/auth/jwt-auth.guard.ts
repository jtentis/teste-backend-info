import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic || this.isDocsRequest(context)) {
      return true;
    }

    return super.canActivate(context);
  }

  private isDocsRequest(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ originalUrl?: string; path?: string; url?: string }>();
    const path = request.originalUrl ?? request.path ?? request.url ?? '';

    return path === '/docs' || path === '/docs-json' || path.startsWith('/docs/');
  }
}
