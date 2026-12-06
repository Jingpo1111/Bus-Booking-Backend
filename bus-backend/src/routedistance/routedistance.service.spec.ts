import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RoutedistanceService } from './routedistance.service';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('x', {
    code,
    clientVersion: 'test',
  });

describe('RoutedistanceService', () => {
  const route = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  let service: RoutedistanceService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        RoutedistanceService,
        { provide: PrismaService, useValue: { route } },
      ],
    }).compile();
    service = module.get(RoutedistanceService);
  });

  it('creates a route', async () => {
    route.create.mockResolvedValue({ id: 1 });
    await service.create({ routeName: 'A-B', distance: 10 });
    expect(route.create).toHaveBeenCalledWith({
      data: { routeName: 'A-B', distance: 10 },
    });
  });

  it('returns 409 for a duplicate name', async () => {
    route.create.mockRejectedValue(prismaError('P2002'));
    await expect(
      service.create({ routeName: 'A-B', distance: 10 }),
    ).rejects.toThrow(ConflictException);
  });

  it('returns 404 when the route is missing', async () => {
    route.findUnique.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);

    route.update.mockRejectedValue(prismaError('P2025'));
    await expect(service.update(99, { distance: 5 })).rejects.toThrow(
      NotFoundException,
    );

    route.delete.mockRejectedValue(prismaError('P2025'));
    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });
});
