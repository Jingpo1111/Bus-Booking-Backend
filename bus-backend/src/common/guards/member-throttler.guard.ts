import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthUser } from '../../auth/auth-user.type';

type RequestWithUser = { user?: AuthUser | null; ip?: string };

/**
 * Rate limit per logged-in user. Admins are never limited.
 * Bind it with @UseGuards() on a controller (not globally): it must run
 * after the login check so it can see who the user is.
 */
@Injectable()
export class MemberThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest<RequestWithUser>();
    return user?.role.name === 'ADMIN';
  }

  protected async getTracker(req: RequestWithUser): Promise<string> {
    return req.user ? `user-${req.user.id}` : (req.ip ?? 'unknown');
  }
}
