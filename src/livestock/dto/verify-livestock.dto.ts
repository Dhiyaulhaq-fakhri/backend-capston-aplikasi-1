import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class VerifyLivestockDto {
  @IsBoolean()
  isApproved: boolean;

  @IsString()
  @IsOptional()
  note?: string;
}