import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { FarmerProfile } from '../../users/entities/farmer-profile.entity.js';
import { Message } from './message.entity.js';

@Entity('conversations')
export class Conversation {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'buyerId' })
    buyer: Relation<User>;

    @Column()
    buyerId: number;

    @ManyToOne(() => FarmerProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'farmerId' })
    farmer: Relation<FarmerProfile>;

    @Column()
    farmerId: number;

    @OneToMany(() => Message, (message) => message.conversation, { cascade: true })
    messages: Message[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}