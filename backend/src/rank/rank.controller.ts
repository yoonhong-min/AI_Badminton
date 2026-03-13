import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RankService } from './rank.service';

@Controller('ranks')
@UseGuards(JwtAuthGuard)
export class RankController {
  constructor(private rankService: RankService) {}

  @Get('event/:eventCode')
  getRanking(@Param('eventCode') eventCode: string) {
    return this.rankService.getRankingByEvent(eventCode);
  }

  @Get('my')
  getMyRanks(@Request() req) {
    return this.rankService.getUserRanks(req.user.id);
  }
}
