import { IsEnum, IsOptional, IsString, IsNumber } from 'class-validator';

export class ParsedResultCorrectionsDto {
  @IsOptional() @IsString() platform?: string;
  @IsOptional() @IsString() competitionName?: string;
  @IsOptional() @IsString() eventCode?: string;
  @IsOptional() @IsString() gradeCode?: string;
  @IsOptional() @IsNumber() ageGroup?: number;
  @IsOptional() @IsNumber() rankNo?: number;
  @IsOptional() @IsString() playerName?: string;
  @IsOptional() @IsString() partnerName?: string;
  @IsOptional() @IsString() competitionDate?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsString() competitionScope?: 'local' | 'national';
}

export class ReviewSubmissionDto {
  @IsEnum(['APPROVE', 'REJECT'])
  action: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  corrections?: ParsedResultCorrectionsDto;
}
