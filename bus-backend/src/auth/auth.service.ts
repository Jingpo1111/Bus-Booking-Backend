import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Prisma } from '../generated/prisma/client';
import { UsersService } from '../users/users.service';
import { PrismaService} from '../prisma/prisma.service';
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly prisma : PrismaService,
  ) {}
  findAll(){
    return this.prisma.user.findMany({orderBy: {id: 'asc'}});
  }
  async register(email: string, password: string, username: string) {
    const passwordHash = await this.passwordHasher.hash(password);
    try {
      const user = await this.users.create(email, passwordHash, username);
      // Never return the password hash.
      return { id: user.id, email: user.email, createdAt: user.createdAt };
    } catch (error) {
      // P2002: unique constraint on email.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    // Also runs for unknown emails, so timing doesn't reveal who is registered.
    const valid = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokens.issue(String(user.id), { method: 'password' });
  }
}
