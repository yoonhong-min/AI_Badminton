import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Competition } from './competition.entity';

@Entity('COMPETITION_RESULT')
export class CompetitionResult {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  competitionId: number;

  @ManyToOne(() => Competition)
  @JoinColumn({ name: 'competitionId' })
  competition: Competition;

  @Column({ length: 10 })
  eventCode: string;

  @Column({ nullable: true })
  ageGroup: number;

  @Column({ length: 10, nullable: true })
  gradeCode: string;

  @Column({ default: false })
  integratedAgeYn: boolean;

  @Column({ default: false })
  integratedGradeYn: boolean;

  @Column({ nullable: true })
  teamCount: number;

  @Column({ nullable: true })
  rankNo: number;

  @Column({ default: false })
  isPrizeYn: boolean;

  @Column({ nullable: true })
  matchedUserId: number;

  @Column({ nullable: true })
  matchedVirtualUserId: number;

  @Column({ nullable: true })
  partnerId: number;

  @Column({ nullable: true })
  partnerVirtualUserId: number;

  @Column({ nullable: true })
  submissionId: number;

  @Column({
    type: 'enum',
    enum: ['PENDING', 'AUTO_APPROVED', 'APPROVED', 'REJECTED', 'UNDER_REVIEW'],
    default: 'PENDING',
  })
  approvalStatus: string;

  @Column({ nullable: true })
  approvedById: number;

  @Column({ type: 'datetime', nullable: true })
  approvedAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}
