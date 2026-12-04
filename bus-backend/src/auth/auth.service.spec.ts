import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Prisma } from '../generated/prisma/client';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  // Cheap cost settings so the tests run fast.
  const hasher = new PasswordHasher({ logN: 10 });
  const users = { findByEmail: jest.fn(), create: jest.fn() };
  const tokens = { issue: jest.fn() };
  let service: AuthService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: PasswordHasher, useValue: hasher },
        { provide: TokenService, useValue: tokens },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  it('registers with a hashed password and does not return the hash', async () => {
    users.create.mockImplementation((email: string, passwordHash: string) =>
      Promise.resolve({ id: 1, email, passwordHash, createdAt: new Date(0) }),
    );

    const result = await service.register('a@b.com', 'secret123');

    expect(result).toEqual({ id: 1, email: 'a@b.com', createdAt: new Date(0) });
    expect(users.create.mock.calls[0][1]).not.toContain('secret123');
  });

  it('rejects a duplicate email', async () => {
    users.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.register('a@b.com', 'secret123')).rejects.toThrow(
      ConflictException,
    );
  });

  it('issues a token for the right password only', async () => {
    users.findByEmail.mockResolvedValue({
      id: 1,
      passwordHash: await hasher.hash('secret123'),
    });
    tokens.issue.mockResolvedValue({ accessToken: 'token' });

    await expect(service.login('a@b.com', 'secret123')).resolves.toEqual({
      accessToken: 'token',
    });
    await expect(service.login('a@b.com', 'wrong')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an unknown email', async () => {
    users.findByEmail.mockResolvedValue(null);

    await expect(service.login('a@b.com', 'secret123')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
