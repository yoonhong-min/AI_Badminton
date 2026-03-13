import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rank } from './rank.entity';
import { GRADE_BASE_SCORES, RANK_SCORES, RECENCY_WEIGHTS } from '../common/constants';

@Injectable()
export class RankService {
  constructor(
    @InjectRepository(Rank)
    private rankRepo: Repository<Rank>,
  ) {}

  async getRankingByEvent(eventCode: string): Promise<Rank[]> {
    return this.rankRepo
      .createQueryBuilder('rank')
      .where('rank.eventCode = :eventCode', { eventCode })
      .orderBy('rank.rankScore', 'DESC')
      .limit(100)
      .getMany();
  }

  async getUserRanks(userId: number): Promise<Rank[]> {
    return this.rankRepo.find({ where: { userId }, order: { rankScore: 'DESC' } });
  }

  calculateRecencyWeight(competitionDate: Date): number {
    const now = new Date();
    const diffMonths = (now.getTime() - competitionDate.getTime()) / (1000 * 60 * 60 * 24 * 30);
    if (diffMonths <= 6) return RECENCY_WEIGHTS.WITHIN_6_MONTHS;
    if (diffMonths <= 12) return RECENCY_WEIGHTS.WITHIN_1_YEAR;
    if (diffMonths <= 24) return RECENCY_WEIGHTS.WITHIN_2_YEARS;
    return RECENCY_WEIGHTS.OLDER;
  }

  getResultScore(rankNo: number): number {
    if (rankNo === 1) return RANK_SCORES.FIRST;
    if (rankNo === 2) return RANK_SCORES.SECOND;
    if (rankNo === 3) return RANK_SCORES.THIRD;
    return RANK_SCORES.PARTICIPATION;
  }
}
