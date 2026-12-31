import { IsEnum, IsOptional, IsString, IsDateString } from 'class-validator';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum.js';

export class CreateTrackingDto {
  @IsEnum(ShipmentStatus)
  status: ShipmentStatus;

  @IsString()
  location: string;

  @IsString()
  description: string;

  @IsDateString()
  @IsOptional()
  eventTime?: string;
}