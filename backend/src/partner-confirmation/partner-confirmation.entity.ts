import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('PARTNER_CONFIRMATION')
export class PartnerConfirmation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  submissionId: number;

  @Column()
  userId: number; // 확인 요청받은 실제 유저

  @Column({ default: 'PENDING' })
  status: string; // PENDING / CONFIRMED / DENIED / CONFLICT

  @CreateDateColumn()
  createdAt: Date;

  @Column({ nullable: true })
  respondedAt: Date;
}
