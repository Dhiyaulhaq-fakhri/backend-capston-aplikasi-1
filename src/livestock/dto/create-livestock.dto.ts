import { IsBoolean, IsDateString, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { LivestockGender, LivestockType } from '../entities/livestock.entity.js';

export class CreateLivestockDto {
    @IsString()
    @IsNotEmpty()
    title: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsEnum(LivestockType)
    type: LivestockType;

    @IsString()
    @IsOptional()
    breed?: string;

    // Karena dari form-data (multipart), angka dikirim sebagai string, jadi butuh @Type
    @IsNumber()
    @Min(0)
    @Type(() => Number) 
    price: number;

    @IsNumber()
    @IsOptional()
    @Type(() => Number)
    weightKg?: number;

    @IsEnum(LivestockGender)
    @IsOptional()
    gender?: LivestockGender;

    @IsInt()
    @IsOptional()
    @Type(() => Number)
    ageYear?: number;

    @IsInt()
    @IsOptional()
    @Type(() => Number)
    ageMonth?: number;

    @IsDateString()
    @IsOptional()
    ageUpdatedAt?: string;

    @IsString()
    @IsOptional()
    healthNote?: string;

    @IsString()
    @IsOptional()
    location?: string;

    // Di dalam class CreateLivestockDto, tambahkan:
    @IsBoolean()
    @IsOptional()
    @Type(() => Boolean) // Karena form-data mengirim string "true"/"false"
    isShareable?: boolean;

    @IsInt()
    @IsOptional()
    @Type(() => Number)
    shareCount?: number;
}