import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role, User } from '../entities';
import { IS_PUBLIC, ROLES_KEY } from './auth.decorators';

/** Runs on every API route: checks the login token, that the user is still active, and the role. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers['authorization'] || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new UnauthorizedException('Please sign in.');
    let payload: { sub: number; tv: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Your sign-in has expired. Please sign in again.');
    }
    const user = await this.users.findOneBy({ id: payload.sub });
    if (!user || !user.active || user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException('Your sign-in is no longer valid. Please sign in again.');
    }
    req.user = user;
    const path: string = req.route?.path || '';
    if (user.mustChangePassword && !/\/auth\/(me|change-password)$/.test(path)) {
      throw new ForbiddenException('Please set a new password first.');
    }
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    if (roles && !roles.includes(user.role)) throw new ForbiddenException('Your login is not allowed to do this.');
    return true;
  }
}
