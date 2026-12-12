import { IsDateString, IsNotEmpty, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSavingDto {
    @IsNumber()
    @Min(1000)
    @Type(() => Number)
    targetAmount: number;

    @IsDateString()
    @IsNotEmpty()
    targetDate: string; // Format: YYYY-MM-DD
}