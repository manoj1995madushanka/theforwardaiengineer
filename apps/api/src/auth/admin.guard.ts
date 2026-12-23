import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { COOKIE, valid } from './session.js';
export const readCookie = (req: Request, name: string) =>
  req.headers.cookie
    ?.split(/;\s*/)
    .map((c) => c.split('='))
    .find(([k]) => k === name)?.[1];
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    if (!valid(readCookie(ctx.switchToHttp().getRequest<Request>(), COOKIE))) throw new UnauthorizedException();
    return true;
  }
}
