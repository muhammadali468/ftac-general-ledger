import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../entities';

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export function checkPasswordRules(p: string) {
  if (typeof p !== 'string' || p.length < 8) throw new BadRequestException('A password needs at least 8 characters.');
  if (p.length > 72) throw new BadRequestException('A password can have at most 72 characters.');
}
export const publicUser = (u: User) => ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active, mustChangePassword: u.mustChangePassword });

// A real hash to compare against when the username doesn't exist, so the reply takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService, @InjectRepository(User) private readonly users: Repository<User>) {}

  async login(username: string, password: string) {
    const u = await this.users.findOneBy({ username: String(username || '').trim().toLowerCase() });
    const ok = await bcrypt.compare(String(password || ''), u ? u.passwordHash : DUMMY_HASH);
    if (!u || !ok || !u.active) throw new UnauthorizedException('Wrong username or password.');
    return { token: await this.jwt.signAsync({ sub: u.id, tv: u.tokenVersion }), user: publicUser(u) };
  }

  async changePassword(user: User, current: string, next: string) {
    if (!(await bcrypt.compare(String(current || ''), user.passwordHash))) throw new BadRequestException('Your current password is not right.');
    checkPasswordRules(next);
    if (next === current) throw new BadRequestException('Choose a password different from the current one.');
    user.passwordHash = await hashPassword(next);
    user.mustChangePassword = false;
    user.tokenVersion += 1;
    await this.users.save(user);
    return { token: await this.jwt.signAsync({ sub: user.id, tv: user.tokenVersion }), user: publicUser(user) };
  }
}
