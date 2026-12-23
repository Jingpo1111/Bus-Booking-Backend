import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth-user.type';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { MemberThrottlerGuard } from '../common/guards/member-throttler.guard';
import { AccessPolicy } from '../common/policy/policy.policy';

@UseGuards(MemberThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  @Can(AccessPolicy,'manage')
  findAll(){
    return this.auth.findAll();
  }
  @Public() // no token needed
  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.auth.register(body.email, body.password, body.username);
  }

  @Public() // no token needed
  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto) {
    return this.auth.login(body.email, body.password);
  }

  /**
   * The signed-in user, from `Authorization: Bearer <token>`:
   * { id, email, username, createdAt, role: { name } }. No token gives 401.
   */
  @Get('me')
  @Can.Anyone() // any signed-in user (the token is still required: not @Public)
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
