import { IsInt, IsOptional, IsString, IsDateString } from 'class-validator';

export class CreateShipmentDto {
  @IsInt()
  orderId: number;

  @IsString()
  @IsOptional()
  courier?: string;

  @IsString()
  @IsOptional()
  trackingNumber?: string;

  @IsDateString()
  @IsOptional()
  estimatedArrival?: string;
}