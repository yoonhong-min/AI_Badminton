import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('COMPETITION')
export class Competition {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 200 })
  name: string;

  @Column({ length: 50, nullable: true })
  platform: string;

  @Column({ name: 'type', type: 'enum', enum: ['NATIONAL', 'REGIONAL'], default: 'NATIONAL' })
  competitionType: string;

  @Column({ length: 100, nullable: true })
  region: string;

  @Column({ type: 'date', nullable: true })
  startDate: string;

  @Column({ type: 'date', nullable: true })
  endDate: string;

  @Column({ length: 500, nullable: true })
  posterUrl: string;

  @Column({ length: 500, nullable: true })
  noticeUrl: string;

  @Column({ length: 200, nullable: true })
  venueName: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  // 승급 커트라인 (null이면 기본값: 15팀 이하→2등, 16팀 이상→3등)
  @Column({ type: 'int', nullable: true })
  promotionCutoff: number;

  @Column({ nullable: true })
  createdByUserId: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
