import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { IsArray, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import { Role, ROLES, User } from '../entities';
import { UsersService } from './users.service';

class UserDto {
  @IsOptional() @IsString() @MaxLength(60) username?: string;
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsIn(ROLES) role?: Role;
  @IsOptional() @IsString() @MaxLength(200) password?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) bookIds?: string[];
}

@Controller('api/users')
@Roles('admin')
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get() list() { return this.users.list(); }
  @Post() create(@Body() b: UserDto) { return this.users.create(b); }
  @Patch(':id') update(@CurrentUser() me: User, @Param('id', ParseIntPipe) id: number, @Body() b: UserDto) { return this.users.update(me, id, b); }
  @Delete(':id') remove(@CurrentUser() me: User, @Param('id', ParseIntPipe) id: number) { return this.users.remove(me, id); }
}
