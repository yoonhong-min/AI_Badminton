import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('RANK')
export class Rank {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column({ length: 10 })
  eventCode: string;

  @Column({ type: 'float', default: 0 })
  rankScore: number;

  @Column({ nullable: true })
  rankNo: number;

  @Column({ type: 'datetime', nullable: true })
  lastCalculatedAt: Date;

  @Column({ type: 'date', nullable: true })
  snapshotDate: string;

  @CreateDateColumn()
  createdAt: Date;
}
