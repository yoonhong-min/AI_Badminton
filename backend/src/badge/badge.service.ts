import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Badge } from './badge.entity';
import { UserBadge } from './user-badge.entity';

@Injectable()
export class BadgeService {
  constructor(
    @InjectRepository(Badge)
    private badgeRepo: Repository<Badge>,
    @InjectRepository(UserBadge)
    private userBadgeRepo: Repository<UserBadge>,
  ) {}

  async findAllBadges(): Promise<Badge[]> {
    return this.badgeRepo.find({ where: { activeYn: true } });
  }

  async findUserBadges(userId: number): Promise<UserBadge[]> {
    return this.userBadgeRepo.find({
      where: { userId },
      relations: ['badge'],
      order: { earnedAt: 'DESC' },
    });
  }

  private getTieredRarity(count: number): { rarity: string; colorCode: string } {
    if (count >= 5) return { rarity: 'Gold', colorCode: '#FFD700' };
    if (count >= 3) return { rarity: 'Silver', colorCode: '#C0C0C0' };
    return { rarity: 'Bronze', colorCode: '#CD7F32' };
  }

  async awardOrUpgradeTieredBadge(
    userId: number,
    code: string,
    name: string,
    category: string,
    description: string,
    count: number,
    referenceType?: string,
    referencePk?: number,
  ): Promise<UserBadge | null> {
    const tier = this.getTieredRarity(count);

    let badge = await this.badgeRepo.findOne({ where: { code } });
    if (!badge) {
      badge = await this.badgeRepo.save(this.badgeRepo.create({
        code, name, category, description,
        rarityRuleType: 'TIERED',
        rarity: tier.rarity,
        colorCode: tier.colorCode,
      }));
    }

    const existing = await this.userBadgeRepo.findOne({ where: { userId, badgeId: badge.id } });
    if (existing) {
      existing.rarityTierAtEarned = tier.rarity;
      existing.colorAtEarned = tier.colorCode;
      return this.userBadgeRepo.save(existing);
    }

    return this.userBadgeRepo.save(this.userBadgeRepo.create({
      userId,
      badgeId: badge.id,
      rarityTierAtEarned: tier.rarity,
      colorAtEarned: tier.colorCode,
      referenceType,
      referencePk,
    }));
  }

  async syncTieredBadge(userId: number, code: string, count: number): Promise<void> {
    const badge = await this.badgeRepo.findOne({ where: { code } });
    if (!badge) return;

    const userBadge = await this.userBadgeRepo.findOne({ where: { userId, badgeId: badge.id } });
    if (count === 0) {
      if (userBadge) await this.userBadgeRepo.remove(userBadge);
    } else {
      const tier = this.getTieredRarity(count);
      if (userBadge) {
        userBadge.rarityTierAtEarned = tier.rarity;
        userBadge.colorAtEarned = tier.colorCode;
        await this.userBadgeRepo.save(userBadge);
      }
    }
  }

  async awardBadge(userId: number, badgeCode: string, referenceType?: string, referencePk?: number): Promise<UserBadge | null> {
    const badge = await this.badgeRepo.findOne({ where: { code: badgeCode } });
    if (!badge) return null;

    // 이미 보유한 뱃지면 중복 지급 안 함
    const existing = await this.userBadgeRepo.findOne({ where: { userId, badgeId: badge.id } });
    if (existing) return existing;

    const userBadge = this.userBadgeRepo.create({
      userId,
      badgeId: badge.id,
      rarityTierAtEarned: badge.rarity,
      colorAtEarned: badge.colorCode,
      referenceType,
      referencePk,
    });
    return this.userBadgeRepo.save(userBadge);
  }

  async seedBadges(): Promise<void> {
    const badges = [
      { code: 'FIRST_SUBMISSION', name: '첫 인증', category: '인증활동', description: '첫 번째 대회 기록을 인증했습니다.', rarity: 'Common', colorCode: '#888888' },
      { code: 'FIRST_COMPETITION', name: '첫 대회', category: '참가', description: '첫 번째 대회에 참가했습니다.', rarity: 'Common', colorCode: '#888888' },
      { code: 'FIRST_PRIZE', name: '첫 입상', category: '입상', description: '처음으로 대회에서 입상했습니다.', rarity: 'Uncommon', colorCode: '#00cc44' },
      { code: 'FIRST_WIN', name: '첫 우승', category: '입상', description: '처음으로 대회에서 우승했습니다.', rarity: 'Rare', colorCode: '#4488ff' },
      { code: 'GRADE_F', name: 'F조 인증', category: '급수', description: 'F조 대회 기록을 인증했습니다.', rarity: 'Common', colorCode: '#888888' },
      { code: 'GRADE_E', name: 'E조 인증', category: '급수', description: 'E조 대회 기록을 인증했습니다.', rarity: 'Common', colorCode: '#888888' },
      { code: 'GRADE_D', name: 'D조 인증', category: '급수', description: 'D조 대회 기록을 인증했습니다.', rarity: 'Uncommon', colorCode: '#00cc44' },
      { code: 'GRADE_C', name: 'C조 인증', category: '급수', description: 'C조 대회 기록을 인증했습니다.', rarity: 'Rare', colorCode: '#4488ff' },
      { code: 'GRADE_B', name: 'B조 인증', category: '급수', description: 'B조 대회 기록을 인증했습니다.', rarity: 'Epic', colorCode: '#aa44ff' },
      { code: 'GRADE_A', name: 'A조 인증', category: '급수', description: 'A조 대회 기록을 인증했습니다.', rarity: 'Legendary', colorCode: '#ff8800' },
      { code: 'GRADE_S', name: 'S조 인증', category: '급수', description: 'S조(자강) 대회 기록을 인증했습니다.', rarity: 'Mythic', colorCode: '#ff2244' },
      { code: 'RECORDS_5', name: '기록 수집가', category: '인증활동', description: '5개의 대회 기록을 인증했습니다.', rarity: 'Common', colorCode: '#888888' },
      { code: 'RECORDS_10', name: '기록 전문가', category: '인증활동', description: '10개의 대회 기록을 인증했습니다.', rarity: 'Uncommon', colorCode: '#00cc44' },
      { code: 'COMPETITION_REGISTERED', name: '첫 대회 등록', category: '서비스기여', description: '처음으로 대회 정보를 등록했습니다.', rarity: 'Uncommon', colorCode: '#00cc44' },
    ];

    for (const b of badges) {
      const exists = await this.badgeRepo.findOne({ where: { code: b.code } });
      if (!exists) {
        await this.badgeRepo.save(this.badgeRepo.create(b));
      }
    }
  }
}
