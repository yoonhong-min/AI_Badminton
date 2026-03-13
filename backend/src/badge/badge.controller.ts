import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BadgeService } from './badge.service';

@Controller('badges')
@UseGuards(JwtAuthGuard)
export class BadgeController {
  constructor(private badgeService: BadgeService) {}

  @Get()
  getAllBadges() {
    return this.badgeService.findAllBadges();
  }

  @Get('my')
  getMyBadges(@Request() req) {
    return this.badgeService.findUserBadges(req.user.id);
  }
}
