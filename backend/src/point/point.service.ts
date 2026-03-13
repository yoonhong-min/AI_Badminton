import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { PointHistory } from './point-history.entity';
import { User } from '../user/user.entity';
import { POINT_REASONS } from '../common/constants';

const POINT_VALUES: Record<string, number> = {
  [POINT_REASONS.RECORD_SUBMISSION]: 5,
  [POINT_REASONS.RECORD_AUTO_APPROVED]: 100,
  [POINT_REASONS.RECORD_APPROVED]: 80,
  [POINT_REASONS.COMPETITION_REGISTERED]: 10,
  [POINT_REASONS.VIRTUAL_USER_LINKED]: 15,
  [POINT_REASONS.ADMIN_GRANT]: 0,
  [POINT_REASONS.PENALTY_FALSE_SUBMISSION]: -30,
  [POINT_REASONS.PENALTY_REJECTION]: -10,
  [POINT_REASONS.ADMIN_DEDUCT]: 0,
};

@Injectable()
export class PointService {
  constructor(
    @InjectRepository(PointHistory)
    private pointHistoryRepo: Repository<PointHistory>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  async earnPoints(userId: number, reasonCode: string, customValue?: number, referenceType?: string, referencePk?: number): Promise<PointHistory> {
    const value = customValue !== undefined ? customValue : (POINT_VALUES[reasonCode] || 0);
    const pointType = value >= 0 ? 'EARN' : 'DEDUCT';

    const history = this.pointHistoryRepo.create({
      userId,
      pointType,
      pointValue: Math.abs(value),
      reasonCode,
      referenceType,
      referencePk,
    });
    await this.pointHistoryRepo.save(history);

    // 유저 총 포인트 업데이트
    await this.userRepo.increment({ id: userId }, 'totalPoints', value);

    return history;
  }

  async findByUserId(userId: number): Promise<PointHistory[]> {
    return this.pointHistoryRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }
}
