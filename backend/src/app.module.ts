import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { CompetitionModule } from './competition/competition.module';
import { SubmissionModule } from './submission/submission.module';
import { VirtualUserModule } from './virtual-user/virtual-user.module';
import { BadgeModule } from './badge/badge.module';
import { PointModule } from './point/point.module';
import { RankModule } from './rank/rank.module';
import { AdminModule } from './admin/admin.module';
import { PartnerConfirmationModule } from './partner-confirmation/partner-confirmation.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get('DB_HOST', 'localhost'),
        port: +config.get('DB_PORT', 3306),
        username: config.get('DB_USERNAME', 'root'),
        password: config.get('DB_PASSWORD', 'password'),
        database: config.get('DB_DATABASE', 'badminton_db'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: true,
        charset: 'utf8mb4',
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    UserModule,
    CompetitionModule,
    SubmissionModule,
    VirtualUserModule,
    BadgeModule,
    PointModule,
    RankModule,
    AdminModule,
    PartnerConfirmationModule,
  ],
})
export class AppModule {}
