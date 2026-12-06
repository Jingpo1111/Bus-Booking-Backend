import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersService } from '../users/users.service';
import type { AuthUser } from './auth-user.type';

/**
 * Reads `Authorization: Bearer <token>`, checks the signature and expiry,
 * then loads the user. A missing or bad token gives 401.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super({ realm: 'bus-booking' });
    registry.registerProvider(this);
  }

  // Runs after the token is verified. null (user deleted) rejects the token.
  validate({ sub }: JwtClaims) {
    const id = Number(sub);
    return Number.isInteger(id) ? this.users.findById(id) : null;
  }
}
