import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PartnerConfirmation } from './partner-confirmation.entity';
import { PartnerConfirmationService } from './partner-confirmation.service';
import { PartnerConfirmationController } from './partner-confirmation.controller';
import { VirtualUserModule } from '../virtual-user/virtual-user.module';
import { BadgeModule } from '../badge/badge.module';

@Module({
  imports: [TypeOrmModule.forFeature([PartnerConfirmation]), VirtualUserModule, BadgeModule],
  providers: [PartnerConfirmationService],
  controllers: [PartnerConfirmationController],
  exports: [PartnerConfirmationService],
})
export class PartnerConfirmationModule {}
