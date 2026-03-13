import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { SubmissionModule } from '../submission/submission.module';
import { VirtualUserModule } from '../virtual-user/virtual-user.module';
import { UserModule } from '../user/user.module';
import { PointModule } from '../point/point.module';
import { BadgeModule } from '../badge/badge.module';
import { CompetitionModule } from '../competition/competition.module';

@Module({
  imports: [SubmissionModule, VirtualUserModule, UserModule, PointModule, BadgeModule, CompetitionModule],
  providers: [AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
