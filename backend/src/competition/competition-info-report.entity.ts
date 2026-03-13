import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Competition } from './competition.entity';

@Entity('COMPETITION_INFO_REPORT')
export class CompetitionInfoReport {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  competitionId: number;

  @ManyToOne(() => Competition)
  @JoinColumn({ name: 'competitionId' })
  competition: Competition;

  @Column()
  userId: number;

  @Column({ length: 200, nullable: true })
  name: string;

  @Column({ length: 50, nullable: true })
  platform: string;

  @Column({ name: 'type', type: 'enum', enum: ['NATIONAL', 'REGIONAL'], nullable: true })
  competitionType: string;

  @Column({ length: 100, nullable: true })
  region: string;

  @Column({ length: 200, nullable: true })
  venueName: string;

  @Column({ type: 'date', nullable: true })
  startDate: string;

  @Column({ type: 'date', nullable: true })
  endDate: string;

  @Column({ length: 500, nullable: true })
  posterUrl: string;

  @Column({ length: 500, nullable: true })
  noticeUrl: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' })
  approvalStatus: string;

  @Column({ nullable: true })
  reviewedById: number;

  @Column({ type: 'datetime', nullable: true })
  reviewedAt: Date;

  @Column({ type: 'text', nullable: true })
  adminNote: string;

  @Column({ type: 'int', nullable: true })
  pointAwarded: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
