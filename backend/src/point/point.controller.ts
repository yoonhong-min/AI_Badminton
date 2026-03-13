import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PointService } from './point.service';

@Controller('points')
@UseGuards(JwtAuthGuard)
export class PointController {
  constructor(private pointService: PointService) {}

  @Get('my')
  getMyPoints(@Request() req) {
    return this.pointService.findByUserId(req.user.id);
  }
}
