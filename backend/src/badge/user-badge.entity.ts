import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Badge } from './badge.entity';

@Entity('USER_BADGE')
export class UserBadge {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @Column()
  badgeId: number;

  @ManyToOne(() => Badge)
  @JoinColumn({ name: 'badgeId' })
  badge: Badge;

  @Column({ length: 50, nullable: true })
  rarityTierAtEarned: string;

  @Column({ length: 20, nullable: true })
  colorAtEarned: string;

  @CreateDateColumn()
  earnedAt: Date;

  @Column({ length: 50, nullable: true })
  referenceType: string;

  @Column({ nullable: true })
  referencePk: number;
}
