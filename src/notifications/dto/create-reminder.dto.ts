import {
    IsDateString,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

export class CreateReminderDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    title: string;

    @IsString()
    @IsNotEmpty()
    message: string;

    @IsDateString()
    scheduledAt: string;

    @IsOptional()
    @IsDateString()
    referenceDate?: string;
}