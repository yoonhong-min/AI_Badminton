import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Submission } from './submission.entity';
import { SubmissionService } from './submission.service';
import { SubmissionController } from './submission.controller';
import { OpenRouterOcrService } from './ocr/openrouter-ocr.service';
import { UserModule } from '../user/user.module';
import { VirtualUserModule } from '../virtual-user/virtual-user.module';
import { CompetitionModule } from '../competition/competition.module';
import { PointModule } from '../point/point.module';
import { BadgeModule } from '../badge/badge.module';
import { PartnerConfirmationModule } from '../partner-confirmation/partner-confirmation.module';

@Module({
  imports: [TypeOrmModule.forFeature([Submission]), UserModule, VirtualUserModule, CompetitionModule, PointModule, BadgeModule, PartnerConfirmationModule],
  providers: [SubmissionService, OpenRouterOcrService],
  controllers: [SubmissionController],
  exports: [SubmissionService],
})
export class SubmissionModule {}
