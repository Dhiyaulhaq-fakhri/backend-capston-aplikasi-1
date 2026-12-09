import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProjectDto {
    @IsString()
    @IsNotEmpty()
    title: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsNumber()
    @Min(100000)
    @Type(() => Number)
    targetCapital: number;

    @IsNumber()
    @Min(0.1)
    @Type(() => Number)
    profitSharePercent: number;

    @IsNumber()
    @Min(1)
    @Type(() => Number)
    durationMonths: number;
}