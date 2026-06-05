import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ path?: string }>();
    const path = request.path ?? '';

    if (
      path === '/auth/login' ||
      path === '/health' ||
      path === '/docs' ||
      path === '/docs-json' ||
      path.startsWith('/docs/')
    ) {
      return true;
    }

    return super.canActivate(context);
  }
}
