import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  /** For the token check: the user without the password hash. */
  findById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        createdAt: true,
        role: { select: { name: true } },
      },
    });
  }

  create(email: string, passwordHash: string, username: string) {
    return this.prisma.user.create({
      data: { email, passwordHash, username },
    });
  }
}
