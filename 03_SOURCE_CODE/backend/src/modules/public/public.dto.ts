import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Public checkout DTOs — strict server-side validation (PRS §21). This is a
 * PUBLIC surface, so every field is validated here; nothing is trusted from the
 * browser. The global ValidationPipe (whitelist + forbidNonWhitelisted) strips
 * anything not declared.
 */

export class CartItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  product_id!: string; // catalogue id, e.g. P-1001 / D-201

  @IsInt()
  @Min(1)
  qty!: number;

  @IsOptional()
  @IsObject()
  options?: Record<string, unknown>; // selected variant options (size/finish)
}

export class CustomerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  // Indian mobile: optional +91, then a 10-digit number starting 6-9 (§21).
  @IsOptional()
  @Matches(/^(\+91)?[6-9]\d{9}$/, { message: 'phone must be a valid Indian mobile (+91 optional)' })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  school?: string;
}

export class AddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  line1!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  line2?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  city!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  state!: string;

  @Matches(/^\d{6}$/, { message: 'pincode must be 6 digits' })
  pincode!: string;
}

export class CheckoutDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items!: CartItemDto[];

  @ValidateNested()
  @Type(() => CustomerDto)
  customer!: CustomerDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  // Idempotency-Key (§20.1): a replay returns the first order, never a duplicate.
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotency_key?: string;
}
