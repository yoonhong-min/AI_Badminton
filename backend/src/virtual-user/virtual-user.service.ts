import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VirtualUser } from './virtual-user.entity';

@Injectable()
export class VirtualUserService {
  constructor(
    @InjectRepository(VirtualUser)
    private virtualUserRepo: Repository<VirtualUser>,
  ) {}

  async findOrCreate(name: string, gender?: string, ageGroup?: number, region?: string): Promise<VirtualUser> {
    const candidates = await this.virtualUserRepo.find({
      where: { name, linkedUserId: null, mergedToVirtualUserId: null },
    });

    // 동명이인 구분: ageGroup과 region이 충돌하지 않는 후보를 찾음
    // null은 "모름"이므로 충돌로 보지 않음 - 어느 한쪽이 null이면 일치로 간주
    const matched = candidates.find(c => {
      const ageMatch = !ageGroup || !c.ageGroupEstimate || c.ageGroupEstimate === ageGroup;
      const regionMatch = !region || !c.regionEstimate || c.regionEstimate === region;
      return ageMatch && regionMatch;
    });

    if (matched) return matched;

    const vu = this.virtualUserRepo.create({
      name,
      genderEstimate: gender,
      ageGroupEstimate: ageGroup,
      regionEstimate: region,
      confidenceScore: 50,
    });
    return this.virtualUserRepo.save(vu);
  }

  async findAll(): Promise<VirtualUser[]> {
    return this.virtualUserRepo.find({ where: { linkedUserId: null }, order: { createdAt: 'DESC' } });
  }

  async linkToUser(virtualUserId: number, userId: number): Promise<VirtualUser> {
    const vu = await this.virtualUserRepo.findOne({ where: { id: virtualUserId } });
    vu.linkedUserId = userId;
    return this.virtualUserRepo.save(vu);
  }

  async findByName(name: string): Promise<VirtualUser | null> {
    return this.virtualUserRepo.findOne({
      where: { name, linkedUserId: null, mergedToVirtualUserId: null },
    });
  }

  async deleteById(id: number): Promise<void> {
    await this.virtualUserRepo.delete(id);
  }

  async merge(fromId: number, toId: number): Promise<VirtualUser> {
    const from = await this.virtualUserRepo.findOne({ where: { id: fromId } });
    from.mergedToVirtualUserId = toId;
    return this.virtualUserRepo.save(from);
  }
}
