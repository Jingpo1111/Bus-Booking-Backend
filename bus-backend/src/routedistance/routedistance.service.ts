import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoutedistanceDto } from './dto/create-routedistance.dto';
import { UpdateRoutedistanceDto } from './dto/update-routedistance.dto';

@Injectable()
export class RoutedistanceService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateRoutedistanceDto) {
    return this.run(() =>
      this.prisma.route.create({
        data: { routeName: dto.routeName, distance: dto.distance },
      }),
    );
  }

  findAll() {
    return this.prisma.route.findMany({ orderBy: { id: 'asc' } });
  }

  async findOne(id: number) {
    const route = await this.prisma.route.findUnique({ where: { id } });
    if (!route) throw new NotFoundException(`Route ${id} not found`);
    return route;
  }

  update(id: number, dto: UpdateRoutedistanceDto) {
    return this.run(
      () =>
        this.prisma.route.update({
          where: { id },
          data: { routeName: dto.routeName, distance: dto.distance },
        }),
      id,
    );
  }

  remove(id: number) {
    return this.run(() => this.prisma.route.delete({ where: { id } }), id);
  }

  /** Turns Prisma errors into HTTP errors. */
  private async run<T>(action: () => Promise<T>, id?: number): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Route name already exists');
        }
        if (error.code === 'P2025') {
          throw new NotFoundException(`Route ${id} not found`);
        }
      }
      throw error;
    }
  }
}
