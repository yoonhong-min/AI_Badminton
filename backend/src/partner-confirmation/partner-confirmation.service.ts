import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { PartnerConfirmation } from './partner-confirmation.entity';
import { VirtualUserService } from '../virtual-user/virtual-user.service';
import { BadgeService } from '../badge/badge.service';

const EVENT_SHORT: Record<string, string> = {
  MS: '남단', WS: '여단', MD: '남복', WD: '여복', XD: '혼복',
};
const GRADE_NEXT: Record<string, string> = {
  F: 'E', E: 'D', D: 'C', C: 'B', B: 'A', A: 'SA', SA: 'S',
};

@Injectable()
export class PartnerConfirmationService {
  constructor(
    @InjectRepository(PartnerConfirmation)
    private repo: Repository<PartnerConfirmation>,
    private dataSource: DataSource,
    private virtualUserService: VirtualUserService,
    private badgeService: BadgeService,
  ) {}

  async createConfirmation(submissionId: number, userId: number): Promise<PartnerConfirmation> {
    const existing = await this.repo.findOne({ where: { submissionId, userId, status: 'PENDING' } });
    if (existing) return existing;
    return this.repo.save(this.repo.create({ submissionId, userId }));
  }

  /** 신규 회원가입 시 — 이름이 일치하는 virtual_user가 있으면 해당 기록들에 대해 확인 요청 생성 */
  async createConfirmationsForNewUser(userId: number, name: string, birthDate: string): Promise<void> {
    const vu = await this.virtualUserService.findByName(name);
    if (!vu) return;

    // 이름이 일치하는 승인된 submission 조회 (ageGroup + competitionDate로 추가 필터)
    const rows: { id: number; parsedResult: any }[] = await this.dataSource.query(
      `SELECT id, parsedResult FROM SUBMISSION
       WHERE approvalStatus IN ('APPROVED', 'AUTO_APPROVED')
         AND JSON_UNQUOTE(JSON_EXTRACT(parsedResult, '$.partnerName')) = ?
         AND confirmedPartnerId IS NULL`,
      [name],
    );

    const birthYear = new Date(birthDate).getFullYear();

    for (const row of rows) {
      const parsed = typeof row.parsedResult === 'string' ? JSON.parse(row.parsedResult) : row.parsedResult;
      const ageGroup: number | null = parsed?.ageGroup ?? null;
      const competitionDate: string | null = parsed?.competitionDate ?? null;

      // 나이대 일치 여부와 무관하게 전부 발송:
      // 정보가 충분하면 나이대 일치 시 발송, 부족하거나 불일치여도 동명이인 중
      // 유일한 후보일 수 있으므로 과확인이 누락보다 낫다.
      await this.createConfirmation(row.id, userId);
    }

    // virtual_user를 실제 유저와 연결
    if (!vu.linkedUserId) {
      await this.virtualUserService.linkToUser(vu.id, userId);
    }
  }

  async findByUserId(userId: number): Promise<any[]> {
    const confirmations = await this.repo.find({
      where: { userId, status: 'PENDING' },
      order: { createdAt: 'DESC' },
    });
    return Promise.all(
      confirmations.map(async c => {
        const [s] = await this.dataSource.query(
          `SELECT s.id, s.parsedResult, s.imageUrl, s.userId, u.name AS submitterName
           FROM SUBMISSION s
           LEFT JOIN USER u ON u.id = s.userId
           WHERE s.id = ?`,
          [c.submissionId],
        );
        const parsed = s?.parsedResult
          ? (typeof s.parsedResult === 'string' ? JSON.parse(s.parsedResult) : s.parsedResult)
          : {};
        return {
          ...c,
          submissionInfo: {
            competitionName: parsed.competitionName ?? null,
            eventCode: parsed.eventCode ?? null,
            gradeCode: parsed.gradeCode ?? null,
            ageGroup: parsed.ageGroup ?? null,
            rankNo: parsed.rankNo ?? null,
            competitionDate: parsed.competitionDate ?? null,
            partnerName: parsed.partnerName ?? null,
            playerName: parsed.playerName ?? null,
            imageUrl: s?.imageUrl ?? null,
            submitterName: s?.submitterName ?? null,
          },
        };
      }),
    );
  }

  /** 파트너가 확인한 기록 목록 (본인 기록으로 보여줄 용도) */
  async findConfirmedByUserId(userId: number): Promise<any[]> {
    const rows: { id: number; parsedResult: any; imageUrl: string; approvalStatus: string; createdAt: Date }[] =
      await this.dataSource.query(
        `SELECT id, parsedResult, imageUrl, approvalStatus, createdAt
         FROM SUBMISSION WHERE confirmedPartnerId = ? ORDER BY createdAt DESC`,
        [userId],
      );
    return rows.map(s => ({
      ...s,
      parsedResult: typeof s.parsedResult === 'string' ? JSON.parse(s.parsedResult) : s.parsedResult,
      isPartnerRecord: true,
    }));
  }

  async respond(id: number, userId: number, action: 'CONFIRM' | 'DENY'): Promise<PartnerConfirmation> {
    const confirmation = await this.repo.findOne({ where: { id } });
    if (!confirmation) throw new NotFoundException('확인 요청을 찾을 수 없습니다.');
    if (confirmation.userId !== userId) throw new ForbiddenException('본인에게 온 요청만 응답할 수 있습니다.');

    if (action === 'DENY') {
      confirmation.status = 'DENIED';
      confirmation.respondedAt = new Date();
      return this.repo.save(confirmation);
    }

    // CONFIRM: 이미 다른 사람이 확인했는지 체크
    const [sub] = await this.dataSource.query(
      'SELECT confirmedPartnerId FROM SUBMISSION WHERE id = ?',
      [confirmation.submissionId],
    );
    const alreadyConfirmedBy: number | null = sub?.confirmedPartnerId ?? null;

    if (alreadyConfirmedBy && alreadyConfirmedBy !== userId) {
      // 충돌 — 기존 확인자와 현재 확인자 모두 CONFLICT로 전환
      await this.repo.update(
        { submissionId: confirmation.submissionId, status: 'CONFIRMED' },
        { status: 'CONFLICT' },
      );
      confirmation.status = 'CONFLICT';
      confirmation.respondedAt = new Date();
      await this.repo.save(confirmation);
      // submission의 confirmedPartnerId 초기화
      await this.dataSource.query(
        'UPDATE SUBMISSION SET confirmedPartnerId = NULL WHERE id = ?',
        [confirmation.submissionId],
      );
      return confirmation;
    }

    // 정상 확인
    confirmation.status = 'CONFIRMED';
    confirmation.respondedAt = new Date();
    const saved = await this.repo.save(confirmation);
    await this.onConfirm(confirmation.submissionId, userId);
    return saved;
  }

  /** 관리자가 충돌을 해소: correctUserId를 최종 파트너로 확정 */
  async resolveConflict(submissionId: number, correctUserId: number): Promise<void> {
    // 올바른 유저 → CONFIRMED, 나머지 → DENIED
    const all = await this.repo.find({ where: { submissionId, status: 'CONFLICT' } });
    for (const c of all) {
      c.status = c.userId === correctUserId ? 'CONFIRMED' : 'DENIED';
      await this.repo.save(c);
    }
    // submission confirmedPartnerId 설정
    await this.dataSource.query(
      'UPDATE SUBMISSION SET confirmedPartnerId = ? WHERE id = ?',
      [correctUserId, submissionId],
    );
    // 뱃지 지급
    await this.onConfirm(submissionId, correctUserId);
  }

  /** 충돌 중인 확인 요청 전체 조회 (관리자용) */
  async findConflicts(): Promise<any[]> {
    const rows: { submissionId: number }[] = await this.dataSource.query(
      `SELECT DISTINCT submissionId FROM PARTNER_CONFIRMATION WHERE status = 'CONFLICT'`,
    );
    return Promise.all(
      rows.map(async r => {
        const conflicts = await this.repo.find({ where: { submissionId: r.submissionId, status: 'CONFLICT' } });
        const [s] = await this.dataSource.query(
          `SELECT s.id, s.parsedResult, s.imageUrl, u.name AS submitterName
           FROM SUBMISSION s LEFT JOIN USER u ON u.id = s.userId WHERE s.id = ?`,
          [r.submissionId],
        );
        const parsed = s?.parsedResult
          ? (typeof s.parsedResult === 'string' ? JSON.parse(s.parsedResult) : s.parsedResult)
          : {};
        // 충돌 유저 이름 조회
        const userIds = conflicts.map(c => c.userId);
        const users: { id: number; name: string }[] = userIds.length
          ? await this.dataSource.query(
              `SELECT id, name FROM USER WHERE id IN (${userIds.map(() => '?').join(',')})`,
              userIds,
            )
          : [];
        const userMap = new Map(users.map(u => [u.id, u.name]));
        return {
          submissionId: r.submissionId,
          submitterName: s?.submitterName ?? null,
          imageUrl: s?.imageUrl ?? null,
          parsedResult: parsed,
          candidates: conflicts.map(c => ({ confirmationId: c.id, userId: c.userId, name: userMap.get(c.userId) ?? '?' })),
        };
      }),
    );
  }

  private async onConfirm(submissionId: number, userId: number): Promise<void> {
    // 1. submission에 confirmedPartnerId 기록
    await this.dataSource.query(
      'UPDATE SUBMISSION SET confirmedPartnerId = ? WHERE id = ?',
      [userId, submissionId],
    );

    // 2. submission 파싱 데이터 읽기
    const [s] = await this.dataSource.query(
      'SELECT parsedResult, approvalStatus FROM SUBMISSION WHERE id = ?',
      [submissionId],
    );
    const parsed = s?.parsedResult
      ? (typeof s.parsedResult === 'string' ? JSON.parse(s.parsedResult) : s.parsedResult)
      : {};
    if (!parsed.eventCode || !parsed.gradeCode) return;

    // 3. virtual_user 연결 (파트너 이름으로 찾아서 linkToUser)
    if (parsed.partnerName) {
      const vu = await this.virtualUserService.findByName(parsed.partnerName);
      if (vu && !vu.linkedUserId) {
        await this.virtualUserService.linkToUser(vu.id, userId);
      }
    }

    // 4. 이 유저가 파트너로 확인된 승인 기록 수 집계 (뱃지 등급 계산용)
    const allConfirmed: { parsedResult: any }[] = await this.dataSource.query(
      `SELECT parsedResult FROM SUBMISSION
       WHERE confirmedPartnerId = ? AND approvalStatus IN ('APPROVED', 'AUTO_APPROVED')`,
      [userId],
    );

    const eventShort = EVENT_SHORT[parsed.eventCode] || parsed.eventCode;

    // 5. 입상 뱃지 (1~3위)
    if (parsed.rankNo >= 1 && parsed.rankNo <= 3) {
      const rankLabel = parsed.rankNo === 1 ? '우승' : parsed.rankNo === 2 ? '준우승' : `${parsed.rankNo}등`;
      const rankCode = `RANK_${parsed.gradeCode}_${parsed.eventCode}_${parsed.rankNo}`;
      const rankName = `${parsed.gradeCode}조 ${eventShort} ${rankLabel}`;
      const rankCount = allConfirmed.filter(r => {
        const p = typeof r.parsedResult === 'string' ? JSON.parse(r.parsedResult) : r.parsedResult;
        return p?.gradeCode === parsed.gradeCode && p?.eventCode === parsed.eventCode && p?.rankNo === parsed.rankNo;
      }).length;
      await this.badgeService.awardOrUpgradeTieredBadge(
        userId, rankCode, rankName, '입상',
        `${parsed.gradeCode}조 ${eventShort} ${rankLabel}를 달성했습니다.`,
        rankCount, 'SUBMISSION', submissionId,
      );
    }

    // 6. 승급 뱃지
    const teamCount = parsed.teamCount ?? 8;
    const cutoff = teamCount <= 15 ? 2 : 3;
    const isPromoted = parsed.rankNo > 0 && parsed.rankNo <= cutoff;
    const nextGrade = GRADE_NEXT[parsed.gradeCode];
    if (isPromoted && parsed.gradeCode !== 'S' && nextGrade) {
      const promoteCode = `PROMOTE_${parsed.eventCode}_TO_${nextGrade}`;
      const promoteName = `${eventShort} ${nextGrade}조로 승급`;
      const promoteCount = allConfirmed.filter(r => {
        const p = typeof r.parsedResult === 'string' ? JSON.parse(r.parsedResult) : r.parsedResult;
        const tc = p?.teamCount ?? 8;
        const co = tc <= 15 ? 2 : 3;
        return p?.gradeCode === parsed.gradeCode && p?.eventCode === parsed.eventCode && p?.rankNo > 0 && p?.rankNo <= co;
      }).length;
      await this.badgeService.awardOrUpgradeTieredBadge(
        userId, promoteCode, promoteName, '승급',
        `${eventShort} ${nextGrade}조로 승급을 달성했습니다.`,
        promoteCount, 'SUBMISSION', submissionId,
      );
    }
  }

  async deleteBySubmissionId(submissionId: number): Promise<void> {
    await this.repo.delete({ submissionId, status: 'PENDING' });
  }
}
