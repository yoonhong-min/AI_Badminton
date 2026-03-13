import { Injectable } from '@nestjs/common';
import { SubmissionService } from '../submission/submission.service';
import { VirtualUserService } from '../virtual-user/virtual-user.service';
import { UserService } from '../user/user.service';
import { PointService } from '../point/point.service';
import { BadgeService } from '../badge/badge.service';
import { CompetitionService } from '../competition/competition.service';
import { POINT_REASONS, COMPETITION_INFO_REPORT_MAX_POINTS } from '../common/constants';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { ReviewCompetitionReportDto } from './dto/review-competition-report.dto';

@Injectable()
export class AdminService {
  constructor(
    private submissionService: SubmissionService,
    private virtualUserService: VirtualUserService,
    private userService: UserService,
    private pointService: PointService,
    private badgeService: BadgeService,
    private competitionService: CompetitionService,
  ) {}

  async getPendingSubmissions() {
    return this.submissionService.findAllPending();
  }

  async reOcrSubmission(id: number) {
    return this.submissionService.reOcr(id);
  }

  async getAllSubmissions() {
    const submissions = await this.submissionService.findAll();
    const users = await this.userService.findAll();
    const userMap = new Map(users.map(u => [u.id, u.name]));
    return submissions.map(s => ({ ...s, userName: userMap.get(s.userId) ?? null }));
  }

  async reviewSubmission(id: number, dto: ReviewSubmissionDto, adminId: number) {
    const submission = await this.submissionService.review(id, dto.action, adminId, dto.note, dto.corrections);

    if (dto.action === 'APPROVE') {
      // Virtual user / Competition 등록
      await this.submissionService.handleApprovalSideEffects(submission);
      // 포인트 지급
      await this.pointService.earnPoints(
        submission.userId,
        POINT_REASONS.RECORD_APPROVED,
        undefined,
        'SUBMISSION',
        submission.id,
      );
      // 첫 인증 뱃지 확인
      await this.badgeService.awardBadge(submission.userId, 'FIRST_SUBMISSION', 'SUBMISSION', submission.id);
    } else {
      // 반려 패널티
      await this.pointService.earnPoints(
        submission.userId,
        POINT_REASONS.PENALTY_REJECTION,
        undefined,
        'SUBMISSION',
        submission.id,
      );
    }

    return submission;
  }

  async getAllUsers() {
    return this.userService.findAll();
  }

  async getVirtualUsers() {
    return this.virtualUserService.findAll();
  }

  async linkVirtualUser(virtualUserId: number, userId: number) {
    return this.virtualUserService.linkToUser(virtualUserId, userId);
  }

  async mergeVirtualUsers(fromId: number, toId: number) {
    return this.virtualUserService.merge(fromId, toId);
  }

  async grantBadge(userId: number, badgeCode: string) {
    return this.badgeService.awardBadge(userId, badgeCode, 'ADMIN');
  }

  async adjustPoints(userId: number, value: number, reason: string) {
    const reasonCode = value >= 0 ? POINT_REASONS.ADMIN_GRANT : POINT_REASONS.ADMIN_DEDUCT;
    return this.pointService.earnPoints(userId, reasonCode, value, 'ADMIN');
  }

  async reviewCorrection(submissionId: number, action: 'APPROVE' | 'REJECT', adminId: number, note?: string) {
    return this.submissionService.reviewCorrection(submissionId, action, adminId, note);
  }

  async directEdit(submissionId: number, corrections: Record<string, any>) {
    return this.submissionService.directEdit(submissionId, corrections);
  }

  async getAllCompetitions() {
    return this.competitionService.findAll();
  }

  async updateCompetition(id: number, data: any) {
    const competition = await this.competitionService.updateCompetition(id, data);
    await this.submissionService.propagateCompetitionChange(id);
    return competition;
  }

  async getCompetitionReports() {
    const reports = await this.competitionService.findAllInfoReports();
    const users = await this.userService.findAll();
    const userMap = new Map(users.map(u => [u.id, u.name]));
    return reports.map(r => ({ ...r, reporterName: userMap.get(r.userId) ?? null }));
  }

  async reviewCompetitionReport(reportId: number, dto: ReviewCompetitionReportDto, adminId: number) {
    const report = await this.competitionService.reviewInfoReport(reportId, dto.action, adminId, dto.note, dto.pointValue, dto.corrections);
    if (dto.action === 'APPROVE') {
      if (dto.pointValue && dto.pointValue > 0) {
        const cappedPoints = Math.min(dto.pointValue, COMPETITION_INFO_REPORT_MAX_POINTS);
        await this.pointService.earnPoints(
          report.userId,
          POINT_REASONS.COMPETITION_INFO_REPORTED,
          cappedPoints,
          'COMPETITION_INFO_REPORT',
          report.id,
        );
      }
      await this.submissionService.propagateCompetitionChange(report.competitionId);
    }
    return report;
  }
}
