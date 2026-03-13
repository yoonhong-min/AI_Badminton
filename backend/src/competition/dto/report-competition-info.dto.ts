import { IsOptional, IsString, IsEnum } from 'class-validator';

export class ReportCompetitionInfoDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() platform?: string;
  @IsOptional() @IsEnum(['NATIONAL', 'REGIONAL']) competitionType?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsString() startDate?: string;
  @IsOptional() @IsString() endDate?: string;
  @IsOptional() @IsString() posterUrl?: string;
  @IsOptional() @IsString() noticeUrl?: string;
  @IsOptional() @IsString() venueName?: string;
  @IsOptional() @IsString() description?: string;
}
