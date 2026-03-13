import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('SUBMISSION')
export class Submission {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ length: 500, nullable: true })
  imageUrl: string;

  @Column({ length: 64, nullable: true })
  imageHash: string;

  @Column({ type: 'json', nullable: true })
  ocrRawResult: object;

  @Column({ type: 'json', nullable: true })
  parsedResult: object;

  @Column({ type: 'float', default: 0 })
  confidenceScore: number;

  @Column({ default: false })
  tamperSuspected: boolean;

  @Column({ default: false })
  imageCropped: boolean;

  @Column({
    type: 'enum',
    enum: ['PENDING', 'AUTO_APPROVED', 'APPROVED', 'REJECTED', 'UNDER_REVIEW'],
    default: 'PENDING',
  })
  approvalStatus: string;

  @Column({ type: 'text', nullable: true })
  adminNote: string;

  @Column({ nullable: true })
  reviewedById: number;

  @Column({ type: 'datetime', nullable: true })
  reviewedAt: Date;

  @Column({ nullable: true })
  competitionResultId: number;

  @Column({ nullable: true })
  competitionId: number;

  // 파트너 확인
  @Column({ nullable: true })
  confirmedPartnerId: number;

  // 수정 요청
  @Column({ type: 'json', nullable: true })
  correctionRequest: object;

  @Column({ type: 'enum', enum: ['PENDING', 'APPROVED', 'REJECTED'], nullable: true })
  correctionStatus: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
