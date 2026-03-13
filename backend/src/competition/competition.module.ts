import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Competition } from './competition.entity';
import { CompetitionResult } from './competition-result.entity';
import { CompetitionInfoReport } from './competition-info-report.entity';
import { CompetitionService } from './competition.service';
import { CompetitionController } from './competition.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Competition, CompetitionResult, CompetitionInfoReport])],
  providers: [CompetitionService],
  controllers: [CompetitionController],
  exports: [CompetitionService, TypeOrmModule],
})
export class CompetitionModule {}
