import { IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { TransactionType } from '../entities/savings-transaction.entity.js';

export class CreateTransactionDto {
    @IsEnum(TransactionType)
    type: TransactionType;

    @IsNumber()
    @Min(1000)
    @Type(() => Number)
    amount: number;

    @IsString()
    @IsOptional()
    note?: string;

    @IsDateString()
    @IsOptional()
    transactionDate?: string;
}