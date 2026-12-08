import { IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { OrderType } from '../entities/order.entity.js';

class OrderItemDto {
    @IsInt()
    @Min(1)
    @IsOptional()
    livestockId: number;

    @IsInt()
    @Min(1)
    @IsOptional() // <-- Tambahkan IsOptional
    shareId?: number; // <-- Tambahkan ini

    @IsInt()
    @Min(1)
    quantity: number;
}

export class CreateOrderDto {
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => OrderItemDto)
    items: OrderItemDto[];

    @IsEnum(OrderType)
    @IsOptional()
    orderType?: OrderType; // Default-nya nanti SALE di service

    @IsString()
    @IsOptional()
    shippingAddress: string;

    @IsString()
    @IsOptional()
    notes?: string;

    // --- Kolom Khusus Donasi ---
    @IsString()
    @IsOptional()
    recipientName?: string;

    @IsString()
    @IsOptional()
    recipientAddress?: string;
}