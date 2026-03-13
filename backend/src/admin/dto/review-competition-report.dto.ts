import { IsEnum, IsOptional, IsString, IsNumber, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class ReviewCompetitionReportDto {
  @IsEnum(['APPROVE', 'REJECT'])
  action: 'APPROVE' | 'REJECT';

  @IsOptional() @IsString() note?: string;

  @IsOptional() @Type(() => Number) @IsNumber() pointValue?: number;

  // 관리자가 제보 내용을 수정하여 반영할 필드 (없으면 제보 원본 사용)
  @IsOptional() @IsObject() corrections?: Record<string, any>;
}
