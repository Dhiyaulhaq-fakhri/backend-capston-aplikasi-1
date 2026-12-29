import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { User } from '../users/entities/user.entity.js';
import { UserRole } from '../common/enums/user-role.enum.js';
import { OAuth2Client } from 'google-auth-library';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
}

export interface AuthResult {
    user: AuthUser;
    accessToken: string;
}


@Injectable()
export class AuthService {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
    ) {}

    async register(dto: RegisterDto): Promise<AuthResult> {
        
        const { confirmPassword, ...createData } = dto; 

        const created = await this.usersService.create(createData);

        const accessToken = await this.signToken(created.id, created.email, created.role);

        return {
            user: this.toAuthUser(created),
            accessToken,
        };
    }

    async login(dto: LoginDto): Promise<AuthResult> {
        const user = await this.usersService.findByEmailWithPassword(dto.email);
        if (!user || !user.password) {
            throw new UnauthorizedException('Email atau password salah');
        }

        const isMatch = await bcrypt.compare(dto.password, user.password);
        if (!isMatch) {
            throw new UnauthorizedException('Email atau password salah');
        }

        const accessToken = await this.signToken(user.id, user.email, user.role);
        return {
            user: this.toAuthUser(user),
            accessToken,
        };
    }

    private signToken(userId: number, email: string, role: UserRole): Promise<string> {
        return this.jwtService.signAsync({ sub: userId, email, role });
    }

    private toAuthUser(
        user: Pick<User, 'id' | 'name' | 'email' | 'phone' | 'role'>,
        ): AuthUser {
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
        };
    }

    // Di dalam class AuthService:
    private googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    async verifyGoogleToken(idToken: string) {
        const ticket = await this.googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID,
        });

        const payload = ticket.getPayload();
        if (!payload || !payload.email || !payload.sub) {
            throw new UnauthorizedException('Token Google tidak valid');
        }

        return {
            email: payload.email,
            sub: payload.sub,
            name: payload.name ?? payload.email, // fallback jika name kosong
        };
    }

    async googleLogin(idToken: string): Promise<AuthResult> {
        const { email, sub, name } = await this.verifyGoogleToken(idToken);

        // 1. Cari berdasarkan googleId
        let user: Omit<User, 'password'> | null = await this.usersService.findByGoogleId(sub);

        // 2. Jika belum, cek email
        if (!user) {
            const existing = await this.usersService.findByEmail(email);

            if (existing) {
            user = await this.usersService.linkGoogleId(existing.id, sub);
            } else {
            user = await this.usersService.createFromGoogle({ name, email, googleId: sub });
            }
        }

        if (!user) {
            throw new UnauthorizedException('Gagal login dengan Google');
        }

        const accessToken = await this.signToken(user.id, user.email, user.role);
        return {
            user: this.toAuthUser(user),
            accessToken,
        };
    }
}
