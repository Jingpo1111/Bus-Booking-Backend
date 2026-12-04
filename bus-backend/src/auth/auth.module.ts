import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    refreshTokens: false;
  }
}

@Module({
  imports: [
    UsersModule,
    AuthenticationModule.forRootAsync({
      // No route is protected yet: only register and login exist.
      globalGuard: false,
      useFactory: () => ({
        accessToken: {
          key: process.env.JWT_SECRET!,
          issuer: 'bus-backend',
          audience: 'bus-booking',
          ttl: '1d',
        },
        refreshToken: false,
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
