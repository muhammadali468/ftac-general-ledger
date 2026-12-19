import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { IsString, MaxLength } from 'class-validator';
import { User } from '../entities';
import { CurrentUser, Public } from './auth.decorators';
import { AuthService, publicUser } from './auth.service';

class LoginDto {
  @IsString() @MaxLength(60) username: string;
  @IsString() @MaxLength(200) password: string;
}
class ChangePasswordDto {
  @IsString() @MaxLength(200) current: string;
  @IsString() @MaxLength(200) next: string;
}

@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body() b: LoginDto) {
    return this.auth.login(b.username, b.password);
  }

  @Get('me')
  me(@CurrentUser() u: User) {
    return publicUser(u);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('change-password')
  @HttpCode(200)
  change(@CurrentUser() u: User, @Body() b: ChangePasswordDto) {
    return this.auth.changePassword(u, b.current, b.next);
  }
}
