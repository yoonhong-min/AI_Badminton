import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('BADGE')
export class Badge {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 100 })
  code: string;

  @Column({ length: 100 })
  name: string;

  @Column({ length: 50 })
  category: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ length: 50, default: 'FIXED' })
  rarityRuleType: string;

  @Column({ length: 50, default: 'Common' })
  rarity: string;

  @Column({ length: 20, default: '#888888' })
  colorCode: string;

  @Column({ default: true })
  activeYn: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
