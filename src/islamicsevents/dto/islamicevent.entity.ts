import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('islamic_events')
@Index(['year', 'eventName'], { unique: true }) // Mencegah duplikasi data
export class IslamicEvent {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    eventName: string; // Contoh: "Idul Adha"

    @Column()
    hijriDate: string; // Contoh: "1447-12-10"

    @Column({ type: 'date' })
    gregorianDate: Date; // Contoh: 2026-05-27 (sudah Masehi dari API)

    @Column({ type: 'int' })
    year: number; // Tahun Masehi (2026)

    @Column({ nullable: true })
    source: string; // "mabims" atau "mabims-computed"

    @CreateDateColumn()
    createdAt: Date;
}