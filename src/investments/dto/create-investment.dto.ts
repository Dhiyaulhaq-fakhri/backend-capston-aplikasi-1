import { IsInt, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateInvestmentDto {
    @IsInt()
    @Type(() => Number)
    projectId: number;

    @IsNumber()
    @Min(10000) // Minimal investasi 10 ribu
    @Type(() => Number)
    amount: number;
}