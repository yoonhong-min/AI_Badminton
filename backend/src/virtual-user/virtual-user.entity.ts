import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('VIRTUAL_USER')
export class VirtualUser {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 50 })
  name: string;

  @Column({ length: 10, nullable: true })
  genderEstimate: string;

  @Column({ nullable: true })
  birthYearEstimate: number;

  @Column({ nullable: true })
  ageGroupEstimate: number;

  @Column({ length: 100, nullable: true })
  regionEstimate: string;

  @Column({ length: 100, nullable: true })
  clubEstimate: string;

  @Column({ type: 'float', default: 0 })
  confidenceScore: number;

  @Column({ nullable: true })
  mergedToVirtualUserId: number;

  @Column({ nullable: true })
  linkedUserId: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
