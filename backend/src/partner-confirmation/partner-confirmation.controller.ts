import { Controller, Get, Put, Param, Body, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';
import { PartnerConfirmationService } from './partner-confirmation.service';

@Controller('partner-confirmations')
@UseGuards(JwtAuthGuard)
export class PartnerConfirmationController {
  constructor(private service: PartnerConfirmationService) {}

  @Get('my')
  getMyConfirmations(@Request() req) {
    return this.service.findByUserId(req.user.id);
  }

  @Get('confirmed-records')
  getConfirmedRecords(@Request() req) {
    return this.service.findConfirmedByUserId(req.user.id);
  }

  @Put(':id/respond')
  respond(
    @Param('id') id: string,
    @Body('action') action: 'CONFIRM' | 'DENY',
    @Request() req,
  ) {
    return this.service.respond(+id, req.user.id, action);
  }

  // 관리자 전용
  @Get('conflicts')
  @UseGuards(AdminGuard)
  getConflicts() {
    return this.service.findConflicts();
  }

  @Put('conflicts/:submissionId/resolve')
  @UseGuards(AdminGuard)
  resolveConflict(
    @Param('submissionId') submissionId: string,
    @Body('correctUserId') correctUserId: number,
  ) {
    return this.service.resolveConflict(+submissionId, correctUserId);
  }
}
