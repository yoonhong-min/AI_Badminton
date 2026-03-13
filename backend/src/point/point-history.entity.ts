import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('POINT_HISTORY')
export class PointHistory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ type: 'enum', enum: ['EARN', 'DEDUCT'] })
  pointType: string;

  @Column({ type: 'int' })
  pointValue: number;

  @Column({ length: 100 })
  reasonCode: string;

  @Column({ length: 50, nullable: true })
  referenceType: string;

  @Column({ nullable: true })
  referencePk: number;

  @Column({
    type: 'enum',
    enum: ['PENDING', 'CONFIRMED', 'CANCELLED'],
    default: 'CONFIRMED',
  })
  approvalStatus: string;

  @CreateDateColumn()
  createdAt: Date;
}
