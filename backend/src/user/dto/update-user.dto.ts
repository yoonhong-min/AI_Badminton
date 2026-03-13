import { IsString, IsOptional } from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  clubName?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
