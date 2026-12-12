import { Policy, type PolicyBefore } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth-user.type';

@Policy()
export class RoutedistancePolicy implements PolicyBefore<AuthUser> {
  // Admin passes every check below, including abilities added later.
  before(user: AuthUser | null) {
    if (user?.role.name === 'ADMIN') return true;
  }

  // Any logged-in user (member) may read routes.
  read(user: AuthUser | null) {
    return !!user;
  }

  // Create, update, delete: nobody but admin (who passes in before()).
  manage(_user: AuthUser | null) {
    return false;
  }
}
