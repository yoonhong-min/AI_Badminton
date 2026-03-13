import { Controller, Get, Put, Body, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UserService } from './user.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private userService: UserService) {}

  @Get('me')
  async getMe(@Request() req) {
    const user = await this.userService.findById(req.user.id);
    const { password, ...result } = user;
    return result;
  }

  @Put('me')
  async updateMe(@Request() req, @Body() dto: UpdateUserDto) {
    const user = await this.userService.update(req.user.id, dto);
    const { password, ...result } = user;
    return result;
  }
}
