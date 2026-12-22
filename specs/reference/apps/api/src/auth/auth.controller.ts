import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Throttle } from '@nestjs/throttler';
import { loginInput, type LoginInput } from '@portfolio/shared';
import { env } from '../env.js';
import { AdminGuard } from './admin.guard.js';
import { checkPassword } from './password.js';
import { COOKIE, issue, TTL } from './session.js';

const attrs = { path: '/', httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'strict' as const };

@Controller('api/auth')
export class AuthController {
  constructor(private readonly host: HttpAdapterHost) {}

  @Post('login')
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(@Body({ schema: loginInput }) { password }: LoginInput, @Res({ passthrough: true }) res: unknown) {
    if (!(await checkPassword(password, env.ADMIN_PASSWORD_HASH)))
      throw new UnauthorizedException('password: Wrong password');
    this.host.httpAdapter.setCookie!(res, COOKIE, issue(), { ...attrs, maxAge: TTL }); // seconds, not milliseconds
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: unknown) {
    this.host.httpAdapter.clearCookie!(res, COOKIE, attrs);
  }

  /** 204 when signed in, 401 when not. The admin pages ask this first. */
  @Get('me')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  me() {}
}
