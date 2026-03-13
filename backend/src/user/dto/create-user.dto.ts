import { IsEmail, IsString, IsEnum, IsOptional, MinLength } from 'class-validator';
import { Gender } from '../user.entity';

export class CreateUserDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  birthDate: string;

  @IsString()
  phone: string;

  @IsEnum(Gender)
  gender: Gender;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  clubName?: string;
}
