import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Submission } from './submission.entity';
import { OpenRouterOcrService } from './ocr/openrouter-ocr.service';
import { CONFIDENCE_THRESHOLD, APPROVAL_STATUS, POINT_REASONS } from '../common/constants';
import { SubmitRecordDto } from './dto/submit-record.dto';
import { OcrExtractedData } from './ocr/ocr.interface';
import { UserService } from '../user/user.service';
import { VirtualUserService } from '../virtual-user/virtual-user.service';
import { CompetitionService } from '../competition/competition.service';
import { PointService } from '../point/point.service';
import { BadgeService } from '../badge/badge.service';
import { PartnerConfirmationService } from '../partner-confirmation/partner-confirmation.service';
import * as crypto from 'crypto';
import * as fs from 'fs';

@Injectable()
export class SubmissionService {
  constructor(
    @InjectRepository(Submission)
    private submissionRepo: Repository<Submission>,
    private mockOcrService: OpenRouterOcrService,
    private userService: UserService,
    private virtualUserService: VirtualUserService,
    private competitionService: CompetitionService,
    private pointService: PointService,
    private badgeService: BadgeService,
    private partnerConfirmationService: PartnerConfirmationService,
  ) {}

  private computeImageHash(imagePath: string): string | null {
    try {
      const absolutePath = imagePath.startsWith('/uploads/')
        ? `${process.cwd()}${imagePath}`
        : imagePath;
      const buffer = fs.readFileSync(absolutePath);
      return crypto.createHash('sha256').update(buffer).digest('hex');
    } catch {
      return null;
    }
  }

  private async checkImageHashDuplicate(userId: number, imageHash: string): Promise<boolean> {
    if (!imageHash) return false;
    const existing = await this.submissionRepo.findOne({
      where: { userId, imageHash },
    });
    // REJECTED 상태는 중복 판정 제외
    if (existing && existing.approvalStatus !== APPROVAL_STATUS.REJECTED) return true;
    return false;
  }

  async preview(imageUrl: string, userId?: number, platformHint?: string) {
    // 해시 기반 중복 확인 (preview 단계에서 미리 알림)
    const imageHash = this.computeImageHash(imageUrl);
    if (imageHash && userId) {
      const isDuplicate = await this.checkImageHashDuplicate(userId, imageHash);
      if (isDuplicate) {
        throw new BadRequestException('이미 제출한 사진입니다. 동일한 이미지는 중복 제출할 수 없습니다.');
      }
    }
    const user = userId ? await this.userService.findById(userId) : null;
    const ocrResult = await this.mockOcrService.extract(imageUrl, platformHint, user?.name);
    return { ...ocrResult, imageHash };
  }

  async submit(userId: number, dto: SubmitRecordDto, imageUrl: string): Promise<Submission> {
    const imageHash = this.computeImageHash(imageUrl);
    if (imageHash && await this.checkImageHashDuplicate(userId, imageHash)) {
      throw new BadRequestException('이미 제출한 사진입니다. 동일한 이미지는 중복 제출할 수 없습니다.');
    }
    const user = await this.userService.findById(userId);
    const ocrResult = await this.mockOcrService.extract(imageUrl, dto.platform, user.name);

    if (ocrResult.imageCropped) {
      throw new BadRequestException('이미지가 잘려 있습니다. 전체 화면을 캡처하여 다시 제출해주세요.');
    }

    const isDuplicate = await this.checkDuplicate(userId, ocrResult);
    return this.saveSubmission(userId, dto, imageUrl, ocrResult, isDuplicate, imageHash);
  }

  async confirm(userId: number, dto: SubmitRecordDto, imageUrl: string, ocrResult: OcrExtractedData | null, imageHash?: string): Promise<Submission> {
    // 해시 중복 체크 (confirm 단계에서 재확인)
    const hash = imageHash || this.computeImageHash(imageUrl);
    if (hash && await this.checkImageHashDuplicate(userId, hash)) {
      throw new BadRequestException('이미 제출한 사진입니다. 동일한 이미지는 중복 제출할 수 없습니다.');
    }
    let result: OcrExtractedData;
    if (ocrResult) {
      result = (!ocrResult.platform && dto.platform)
        ? { ...ocrResult, platform: dto.platform }
        : ocrResult;
    } else {
      const user = await this.userService.findById(userId);
      result = await this.mockOcrService.extract(imageUrl, dto.platform, user.name);
    }
    const isDuplicate = await this.checkDuplicate(userId, result);
    return this.saveSubmission(userId, dto, imageUrl, result, isDuplicate, hash);
  }

  private async saveSubmission(userId: number, dto: SubmitRecordDto, imageUrl: string, ocrResult: OcrExtractedData, isDuplicate = false, imageHash?: string): Promise<Submission> {
    // 중복 제출은 즉시 REJECTED 저장
    if (isDuplicate) {
      const submission = this.submissionRepo.create({
        userId,
        imageUrl,
        ocrRawResult: { rawText: ocrResult.rawText, nameMatched: false, userName: '' },
        parsedResult: {},
        confidenceScore: 0,
        tamperSuspected: false,
        imageCropped: false,
        approvalStatus: APPROVAL_STATUS.REJECTED,
        adminNote: '중복 제출: 동일한 대회 결과 사진이 이미 등록되어 있습니다.',
      });
      return this.submissionRepo.save(submission);
    }

    // 사용자 이름과 OCR 이름 매칭 여부 확인
    const user = await this.userService.findById(userId);
    const userName = user.name;

    // VLM이 "이름1 이름2" 두 이름을 playerName 한 필드에 합쳐 반환한 경우 분리
    let p1 = ocrResult.playerName;
    let p2 = ocrResult.partnerName;
    if (p1 && /^[가-힣]{2,4} [가-힣]{2,4}$/.test(p1.trim())) {
      const parts = p1.trim().split(' ');
      p1 = parts[0];
      if (!p2) p2 = parts[1];
    }
    const nameMatched = (p1 && (p1 === userName || userName.includes(p1))) ||
                        (p2 && (p2 === userName || userName.includes(p2)));

    // 이름 불일치 시 신뢰도 대폭 하락
    let confidence = ocrResult.confidence;
    if (!nameMatched && (p1 || p2)) {
      confidence = Math.min(confidence, 20);
    }

    // 승인 상태 결정
    let approvalStatus: string;
    if (ocrResult.tamperSuspected || (!nameMatched && (p1 || p2))) {
      approvalStatus = APPROVAL_STATUS.UNDER_REVIEW;
    } else if (confidence >= CONFIDENCE_THRESHOLD.AUTO_APPROVE) {
      approvalStatus = APPROVAL_STATUS.AUTO_APPROVED;
    } else {
      approvalStatus = APPROVAL_STATUS.UNDER_REVIEW;
    }

    const submission = this.submissionRepo.create({
      userId,
      imageUrl,
      imageHash: imageHash || undefined,
      ocrRawResult: {
        rawText: ocrResult.rawText,
        nameMatched,
        userName,
      },
      parsedResult: {
        platform: ocrResult.platform || dto.platform,
        competitionName: ocrResult.competitionName || dto.competitionName,
        eventCode: ocrResult.eventCode || dto.eventCode,
        gradeCode: ocrResult.gradeCode || dto.gradeCode,
        ageGroup: ocrResult.ageGroup ?? dto.ageGroup,
        rankNo: ocrResult.rankNo != null ? ocrResult.rankNo : dto.rankNo,
        playerName: this.resolvePlayerName(dto.myName || userName, p1, p2),
        partnerName: this.resolvePartnerName(dto.myName || userName, p1, p2),
        competitionDate: ocrResult.competitionDate,
        region: ocrResult.region,
        competitionScope: ocrResult.competitionScope ?? this.deriveCompetitionScope(ocrResult.competitionName || dto.competitionName),
        teamCount: dto.teamCount,
        nameMatched,
      },
      confidenceScore: confidence,
      tamperSuspected: ocrResult.tamperSuspected,
      imageCropped: ocrResult.imageCropped,
      approvalStatus,
    });

    const saved = await this.submissionRepo.save(submission);

    if (approvalStatus === APPROVAL_STATUS.AUTO_APPROVED) {
      await this.handleApprovalSideEffects(saved);
      await this.pointService.earnPoints(userId, POINT_REASONS.RECORD_AUTO_APPROVED, undefined, 'SUBMISSION', saved.id);
    }

    return saved;
  }

  // AUTO_APPROVED(자동) 또는 APPROVED(관리자) 시 공통 처리
  async handleApprovalSideEffects(submission: Submission): Promise<void> {
    const parsed = submission.parsedResult as Record<string, any>;
    if (!parsed) return;

    // 1. COMPETITION 등록 (대회명이 있으면 찾거나 생성) + competitionId 저장
    if (parsed.competitionName) {
      const competition = await this.competitionService.findOrCreateByName(
        parsed.competitionName,
        parsed.platform,
        parsed.region,
        parsed.competitionScope,
        parsed.competitionDate,
      );
      submission.competitionId = competition.id;
      await this.submissionRepo.save(submission);
    }

    // 2. 파트너 처리 (이름 + 나이대 매칭 → 실제 유저면 확인 요청, 없으면 virtual_user 등록)
    if (parsed.partnerName) {
      const matchedUsers = await this.findPartnerUsers(parsed.partnerName, parsed.ageGroup, parsed.competitionDate);
      if (matchedUsers.length > 0) {
        for (const u of matchedUsers) {
          await this.partnerConfirmationService.createConfirmation(submission.id, u.id);
        }
      } else {
        const gender = await this.derivePartnerGender(parsed.eventCode, submission.userId);
        await this.virtualUserService.findOrCreate(
          parsed.partnerName,
          gender,
          parsed.ageGroup,
          parsed.region,
        );
      }
    }

    // 3. 입상/승급 뱃지 체크
    await this.checkAndAwardAchievementBadges(submission);
  }

  /**
   * 동명이인 필터: 대회날짜 기준 유저의 나이 10년 단위가 ageGroup과 일치하는지 확인.
   * ageGroup 또는 competitionDate가 없으면 필터 불가 → 후보로 포함.
   */
  private isAgeGroupMatch(user: { birthDate: string }, ageGroup: number | null, competitionDate: string | null): boolean {
    if (!ageGroup || !competitionDate || !user.birthDate) return true; // 정보 부족 → 일단 포함
    const refYear = new Date(competitionDate).getFullYear();
    const birthYear = new Date(user.birthDate).getFullYear();
    const age = refYear - birthYear;
    const decade = Math.floor(age / 10) * 10; // 25세 → 20, 33세 → 30
    return decade === ageGroup;
  }

  /** 이름 + 나이대 기반으로 파트너 후보 유저를 반환.
   *  - 나이대가 일치하는 유저만 반환
   *  - 정보 부족(ageGroup/competitionDate 없음)이거나 아무도 일치하지 않으면 동명이인 전원 반환
   */
  private async findPartnerUsers(partnerName: string, ageGroup: number | null, competitionDate: string | null) {
    const candidates = await this.userService.findAllByName(partnerName);
    if (candidates.length === 0) return [];
    const matched = candidates.filter(u => this.isAgeGroupMatch(u, ageGroup, competitionDate));
    // 필터 후 아무도 없으면(정보 불충분 또는 불일치) → 동명이인 전원에게 확인 요청
    return matched.length > 0 ? matched : candidates;
  }

  private isPromoted(parsed: any): boolean {
    const rankNo = parsed?.rankNo;
    const teamCount = parsed?.teamCount;
    if (!rankNo || rankNo <= 0) return false;
    const cutoff = teamCount && teamCount <= 15 ? 2 : 3;
    return rankNo <= cutoff;
  }

  private getNextGrade(grade: string): string | null {
    const map: Record<string, string> = { F: 'E', E: 'D', D: 'C', C: 'B', B: 'A', A: 'SA', SA: 'S' };
    return map[grade] ?? null;
  }

  private getRankLabel(rank: number): string {
    if (rank === 1) return '우승';
    if (rank === 2) return '준우승';
    return `${rank}등`;
  }

  private async checkAndAwardAchievementBadges(submission: Submission): Promise<void> {
    const parsed = submission.parsedResult as any;
    if (!parsed?.eventCode || !parsed?.gradeCode) return;

    const EVENT_SHORT: Record<string, string> = {
      MS: '남단', WS: '여단', MD: '남복', WD: '여복', XD: '혼복',
    };
    const eventShort = EVENT_SHORT[parsed.eventCode] || parsed.eventCode;

    const allApproved = await this.submissionRepo.find({
      where: [
        { userId: submission.userId, approvalStatus: APPROVAL_STATUS.APPROVED },
        { userId: submission.userId, approvalStatus: APPROVAL_STATUS.AUTO_APPROVED },
      ],
    });

    // 1. 입상 뱃지: 1~3위 달성 시
    if (parsed.rankNo >= 1 && parsed.rankNo <= 3) {
      const rankLabel = this.getRankLabel(parsed.rankNo);
      const rankCode = `RANK_${parsed.gradeCode}_${parsed.eventCode}_${parsed.rankNo}`;
      const rankName = `${parsed.gradeCode}조 ${eventShort} ${rankLabel}`;
      const rankCount = allApproved.filter(s => {
        const p = s.parsedResult as any;
        return p?.gradeCode === parsed.gradeCode && p?.eventCode === parsed.eventCode && p?.rankNo === parsed.rankNo;
      }).length;
      await this.badgeService.awardOrUpgradeTieredBadge(
        submission.userId, rankCode, rankName, '입상',
        `${parsed.gradeCode}조 ${eventShort} ${rankLabel}를 달성했습니다.`,
        rankCount, 'SUBMISSION', submission.id,
      );
    }

    // 2. 승급 뱃지: 승급 조건 충족 + S조 제외 (S는 최고 등급)
    if (this.isPromoted(parsed) && parsed.gradeCode !== 'S') {
      const nextGrade = this.getNextGrade(parsed.gradeCode);
      if (nextGrade) {
        const promoteCode = `PROMOTE_${parsed.eventCode}_TO_${nextGrade}`;
        const promoteName = `${eventShort} ${nextGrade}조로 승급`;
        const promoteCount = allApproved.filter(s => {
          const p = s.parsedResult as any;
          return p?.gradeCode === parsed.gradeCode && p?.eventCode === parsed.eventCode && this.isPromoted(p);
        }).length;
        await this.badgeService.awardOrUpgradeTieredBadge(
          submission.userId, promoteCode, promoteName, '승급',
          `${eventShort} ${nextGrade}조로 승급을 달성했습니다.`,
          promoteCount, 'SUBMISSION', submission.id,
        );
      }
    }
  }

  async matchPlayerName(userId: number, ocrResult: OcrExtractedData): Promise<{ matched: boolean; myName: string | null; partnerName: string | null }> {
    try {
      const user = await this.userService.findById(userId);
      const userName = user.name;
      const p1 = ocrResult.playerName;
      const p2 = ocrResult.partnerName;

      if (p1 && p1 === userName) return { matched: true, myName: p1, partnerName: p2 };
      if (p2 && p2 === userName) return { matched: true, myName: p2, partnerName: p1 };

      // 이름 일부 포함 여부 체크 (OCR 오인식 대비)
      if (p1 && userName.includes(p1)) return { matched: true, myName: p1, partnerName: p2 };
      if (p2 && userName.includes(p2)) return { matched: true, myName: p2, partnerName: p1 };

      return { matched: false, myName: null, partnerName: null };
    } catch {
      return { matched: false, myName: null, partnerName: null };
    }
  }

  private async checkDuplicate(userId: number, ocrResult: OcrExtractedData): Promise<boolean> {
    const existing = await this.submissionRepo.find({ where: { userId } });

    for (const submission of existing) {
      if (submission.approvalStatus === APPROVAL_STATUS.REJECTED) continue;

      const existingRaw = (submission.ocrRawResult as Record<string, any>)?.rawText;

      // rawText가 동일하면 완전 동일 사진 → 즉시 중복
      if (existingRaw && ocrResult.rawText && existingRaw.trim() === ocrResult.rawText.trim()) {
        return true;
      }

      // parsedResult 필드 유사도 비교 (보조)
      const COMPARE_FIELDS: (keyof OcrExtractedData)[] = [
        'competitionName', 'eventCode', 'gradeCode',
        'ageGroup', 'rankNo', 'playerName', 'partnerName', 'competitionDate', 'region',
      ];
      const parsed = submission.parsedResult as Record<string, any>;
      if (!parsed) continue;

      const comparableFields = COMPARE_FIELDS.filter(f => ocrResult[f] != null);
      if (comparableFields.length < 3) continue;

      const matchCount = comparableFields.filter(f => {
        const newVal = String(ocrResult[f]);
        const oldVal = parsed[f] != null ? String(parsed[f]) : null;
        return oldVal !== null && newVal === oldVal;
      }).length;

      if (matchCount / comparableFields.length >= 0.95) return true;
    }
    return false;
  }

  private nameMatches(candidate: string, myName: string): boolean {
    return candidate === myName || myName.includes(candidate) || candidate.includes(myName);
  }

  private resolvePlayerName(myName: string | undefined, p1: string | null, p2: string | null): string | null {
    if (!myName) return p1;
    if (p1 && this.nameMatches(p1, myName)) return p1;
    if (p2 && this.nameMatches(p2, myName)) return p2;
    return p1;
  }

  private resolvePartnerName(myName: string | undefined, p1: string | null, p2: string | null): string | null {
    if (!myName) return p2;
    if (p1 && this.nameMatches(p1, myName)) return p2;
    if (p2 && this.nameMatches(p2, myName)) return p1;
    return p2;
  }

  async findByUserId(userId: number) {
    const submissions = await this.submissionRepo.find({ where: { userId }, order: { createdAt: 'DESC' } });
    return this.enrichWithPromotion(submissions);
  }

  async findById(id: number): Promise<Submission> {
    const s = await this.submissionRepo.findOne({ where: { id } });
    if (!s) throw new NotFoundException('제출 기록을 찾을 수 없습니다.');
    return s;
  }

  async findAllPending(): Promise<Submission[]> {
    return this.submissionRepo.find({
      where: [{ approvalStatus: APPROVAL_STATUS.UNDER_REVIEW }, { approvalStatus: APPROVAL_STATUS.PENDING }],
      order: { createdAt: 'ASC' },
    });
  }

  async review(id: number, action: 'APPROVE' | 'REJECT', adminId: number, note?: string, corrections?: Record<string, any>): Promise<Submission> {
    const submission = await this.findById(id);
    submission.approvalStatus = action === 'APPROVE' ? APPROVAL_STATUS.APPROVED : APPROVAL_STATUS.REJECTED;
    submission.reviewedById = adminId;
    submission.reviewedAt = new Date();
    if (note) submission.adminNote = note;
    if (corrections && Object.keys(corrections).length > 0) {
      submission.parsedResult = { ...(submission.parsedResult as object || {}), ...corrections };
    }
    return this.submissionRepo.save(submission);
  }

  async findAll() {
    const submissions = await this.submissionRepo.find({ order: { createdAt: 'DESC' } });
    return this.enrichWithPromotion(submissions);
  }

  async requestCorrection(submissionId: number, userId: number, corrections: Record<string, any>): Promise<Submission> {
    const submission = await this.findById(submissionId);
    if (submission.userId !== userId) throw new NotFoundException('본인 기록만 수정 요청할 수 있습니다.');
    if (submission.correctionStatus === 'PENDING') throw new Error('이미 검토 중인 수정 요청이 있습니다.');
    submission.correctionRequest = corrections;
    submission.correctionStatus = 'PENDING';
    return this.submissionRepo.save(submission);
  }

  async reviewCorrection(submissionId: number, action: 'APPROVE' | 'REJECT', adminId: number, note?: string): Promise<Submission> {
    const submission = await this.findById(submissionId);
    const oldParsed = { ...(submission.parsedResult as any) };
    const corrections = submission.correctionRequest as Record<string, any> | null;

    if (action === 'APPROVE' && corrections) {
      submission.parsedResult = { ...(submission.parsedResult as object || {}), ...corrections };
    }
    submission.correctionStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    if (note) submission.adminNote = note;
    const saved = await this.submissionRepo.save(submission);

    const isApproved = saved.approvalStatus === APPROVAL_STATUS.APPROVED || saved.approvalStatus === APPROVAL_STATUS.AUTO_APPROVED;
    if (action === 'APPROVE') {
      if (isApproved) {
        await this.syncAchievementBadgesAfterEdit(saved, oldParsed);
      }
      // 파트너명이 수정 요청에 포함된 경우 처리
      if (corrections && 'partnerName' in corrections) {
        await this.handlePartnerNameChange(
          saved,
          oldParsed.partnerName ?? null,
          corrections.partnerName ?? null,
        );
      }
    }
    return saved;
  }

  async directEdit(submissionId: number, corrections: Record<string, any>): Promise<Submission> {
    const submission = await this.findById(submissionId);
    const oldParsed = { ...(submission.parsedResult as any) };
    submission.parsedResult = { ...(submission.parsedResult as object || {}), ...corrections };
    const saved = await this.submissionRepo.save(submission);
    const isApproved = saved.approvalStatus === APPROVAL_STATUS.APPROVED || saved.approvalStatus === APPROVAL_STATUS.AUTO_APPROVED;
    if (isApproved) {
      await this.syncAchievementBadgesAfterEdit(saved, oldParsed);
    }
    return saved;
  }

  private async syncAchievementBadgesAfterEdit(submission: Submission, oldParsed: any): Promise<void> {
    const newParsed = submission.parsedResult as any;
    const toSync = new Set<string>();

    // 영향받는 뱃지 코드 수집
    for (const p of [oldParsed, newParsed]) {
      if (!p?.gradeCode || !p?.eventCode) continue;
      // 입상 뱃지
      if (p.rankNo >= 1 && p.rankNo <= 3) {
        toSync.add(`RANK_${p.gradeCode}_${p.eventCode}_${p.rankNo}`);
      }
      // 승급 뱃지 (종목 포함, S조만 제외)
      if (p.gradeCode !== 'S') {
        const ng = this.getNextGrade(p.gradeCode);
        if (ng) toSync.add(`PROMOTE_${p.eventCode}_TO_${ng}__FROM_${p.gradeCode}`);
      }
    }
    if (toSync.size === 0) return;

    const allApproved = await this.submissionRepo.find({
      where: [
        { userId: submission.userId, approvalStatus: APPROVAL_STATUS.APPROVED },
        { userId: submission.userId, approvalStatus: APPROVAL_STATUS.AUTO_APPROVED },
      ],
    });

    for (const code of toSync) {
      let count = 0;
      if (code.startsWith('RANK_')) {
        const [, grade, event, rankStr] = code.split('_');
        const rank = parseInt(rankStr);
        count = allApproved.filter(s => {
          const p = s.parsedResult as any;
          return p?.gradeCode === grade && p?.eventCode === event && p?.rankNo === rank;
        }).length;
        await this.badgeService.syncTieredBadge(submission.userId, code, count);
      } else if (code.startsWith('PROMOTE_')) {
        // PROMOTE_{event}_TO_{nextGrade}__FROM_{fromGrade}
        const [realCode, fromGrade] = code.split('__FROM_');
        const eventCode = realCode.split('_')[1]; // PROMOTE_{event}_TO_{next}
        count = allApproved.filter(s => {
          const p = s.parsedResult as any;
          return p?.gradeCode === fromGrade && p?.eventCode === eventCode && this.isPromoted(p);
        }).length;
        await this.badgeService.syncTieredBadge(submission.userId, realCode, count);
      }
    }
  }

  private async handlePartnerNameChange(
    submission: Submission,
    oldPartnerName: string | null,
    newPartnerName: string | null,
  ): Promise<void> {
    const parsed = submission.parsedResult as any;

    // 1. 기존 파트너(virtual_user)가 이 submission에서만 참조되면 삭제
    if (oldPartnerName && oldPartnerName !== newPartnerName) {
      const vu = await this.virtualUserService.findByName(oldPartnerName);
      if (vu) {
        const otherRefs = await this.submissionRepo
          .createQueryBuilder('s')
          .where('s.id != :id', { id: submission.id })
          .andWhere("JSON_UNQUOTE(JSON_EXTRACT(s.parsedResult, '$.partnerName')) = :name", { name: oldPartnerName })
          .getCount();
        if (otherRefs === 0) {
          await this.virtualUserService.deleteById(vu.id);
        }
      }
      // 기존 파트너에게 보낸 확인 요청도 취소
      await this.partnerConfirmationService.deleteBySubmissionId(submission.id);
    }

    // 2. 새 파트너 처리 (이름 + 나이대 매칭)
    if (newPartnerName) {
      const matchedUsers = await this.findPartnerUsers(newPartnerName, parsed.ageGroup, parsed.competitionDate);
      if (matchedUsers.length > 0) {
        for (const u of matchedUsers) {
          await this.partnerConfirmationService.createConfirmation(submission.id, u.id);
        }
      } else {
        const gender = await this.derivePartnerGender(parsed.eventCode, submission.userId);
        await this.virtualUserService.findOrCreate(newPartnerName, gender, parsed.ageGroup, parsed.region);
      }
    }
  }

  async reOcr(submissionId: number): Promise<Submission> {
    const submission = await this.findById(submissionId);
    if (!submission.imageUrl) throw new BadRequestException('이미지가 없는 기록은 재처리할 수 없습니다.');

    const user = await this.userService.findById(submission.userId);
    const oldParsed = { ...(submission.parsedResult as any) };

    const ocrResult = await this.mockOcrService.extract(
      submission.imageUrl,
      oldParsed.platform ?? undefined,
      user.name,
    );

    submission.ocrRawResult = { rawText: ocrResult.rawText, nameMatched: false, userName: user.name };
    submission.parsedResult = {
      ...oldParsed,
      platform: ocrResult.platform ?? oldParsed.platform,
      competitionName: ocrResult.competitionName ?? oldParsed.competitionName,
      eventCode: ocrResult.eventCode ?? oldParsed.eventCode,
      gradeCode: ocrResult.gradeCode ?? oldParsed.gradeCode,
      ageGroup: ocrResult.ageGroup ?? oldParsed.ageGroup,
      rankNo: ocrResult.rankNo ?? oldParsed.rankNo,
      playerName: ocrResult.playerName ?? oldParsed.playerName,
      partnerName: ocrResult.partnerName ?? oldParsed.partnerName,
      competitionDate: ocrResult.competitionDate ?? oldParsed.competitionDate,
      region: ocrResult.region ?? oldParsed.region,
      competitionScope: ocrResult.competitionScope ?? oldParsed.competitionScope,
    };
    submission.confidenceScore = ocrResult.confidence ?? submission.confidenceScore;
    submission.tamperSuspected = ocrResult.tamperSuspected;

    const saved = await this.submissionRepo.save(submission);

    const isApproved = saved.approvalStatus === APPROVAL_STATUS.APPROVED || saved.approvalStatus === APPROVAL_STATUS.AUTO_APPROVED;
    if (isApproved) {
      await this.syncAchievementBadgesAfterEdit(saved, oldParsed);
    }
    return saved;
  }

  async propagateCompetitionChange(competitionId: number): Promise<void> {
    const competition = await this.competitionService.findById(competitionId);
    const scope = competition.competitionType === 'NATIONAL' ? 'national' : 'local';

    const submissions = await this.submissionRepo.find({
      where: { competitionId },
    });
    if (!submissions.length) return;

    for (const sub of submissions) {
      const parsed = (sub.parsedResult as any) || {};
      sub.parsedResult = { ...parsed, competitionName: competition.name, competitionScope: scope };
    }
    await this.submissionRepo.save(submissions);
  }

  private async enrichWithPromotion(submissions: Submission[]) {
    const ids = submissions.map(s => s.competitionResultId).filter(Boolean) as number[];
    const results = await this.competitionService.findResultsByIds(ids);
    const cutoffMap = new Map(results.map(r => [r.id, r.competition?.promotionCutoff ?? null]));
    return submissions.map(s => ({
      ...s,
      promotionCutoff: s.competitionResultId ? cutoffMap.get(s.competitionResultId) ?? null : null,
    }));
  }

  private async derivePartnerGender(eventCode: string | null, submitterUserId: number): Promise<string | undefined> {
    if (!eventCode) return undefined;
    // 남자복식: 파트너도 남성
    if (eventCode === 'MD') return 'MALE';
    // 여자복식: 파트너도 여성
    if (eventCode === 'WD') return 'FEMALE';
    // 혼합복식: 제출자와 반대 성별
    if (eventCode === 'XD') {
      try {
        const user = await this.userService.findById(submitterUserId);
        return user.gender === 'MALE' ? 'FEMALE' : 'MALE';
      } catch {
        return undefined;
      }
    }
    // 단식은 파트너 없음
    return undefined;
  }

  private deriveCompetitionScope(competitionName: string | null | undefined): 'local' | 'national' {
    if (!competitionName) return 'national';
    const localPatterns = /구협회|시협회|도협회|구체육회|구청장|시장배|군수배|[가-힣]{1,4}(구|시|군|동|읍|면)\s*(배|대회|오픈|선수권)/;
    return localPatterns.test(competitionName) ? 'local' : 'national';
  }
}
