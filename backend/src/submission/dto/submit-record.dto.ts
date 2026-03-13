import { IsOptional, IsString, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class SubmitRecordDto {
  @IsOptional()
  @IsString()
  eventCode?: string;

  @IsOptional()
  @IsString()
  gradeCode?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ageGroup?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  rankNo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  teamCount?: number;

  @IsOptional()
  @IsString()
  competitionName?: string;

  @IsOptional()
  @IsString()
  myName?: string;

  @IsOptional()
  @IsString()
  platform?: string;
}
