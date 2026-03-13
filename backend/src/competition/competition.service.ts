import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Competition } from './competition.entity';
import { CompetitionResult } from './competition-result.entity';
import { CompetitionInfoReport } from './competition-info-report.entity';
import { CreateCompetitionDto } from './dto/create-competition.dto';
import { ReportCompetitionInfoDto } from './dto/report-competition-info.dto';

@Injectable()
export class CompetitionService {
  constructor(
    @InjectRepository(Competition)
    private competitionRepo: Repository<Competition>,
    @InjectRepository(CompetitionResult)
    private resultRepo: Repository<CompetitionResult>,
    @InjectRepository(CompetitionInfoReport)
    private infoReportRepo: Repository<CompetitionInfoReport>,
  ) {}

  async createCompetition(dto: CreateCompetitionDto, userId: number): Promise<Competition> {
    const competition = this.competitionRepo.create({ ...dto, createdByUserId: userId });
    return this.competitionRepo.save(competition);
  }

  async findAll(): Promise<Competition[]> {
    return this.competitionRepo.find({ order: { startDate: 'DESC', createdAt: 'DESC' } });
  }

  async findById(id: number): Promise<Competition> {
    const c = await this.competitionRepo.findOne({ where: { id } });
    if (!c) throw new NotFoundException('대회를 찾을 수 없습니다.');
    return c;
  }

  async findResultsByUserId(userId: number): Promise<CompetitionResult[]> {
    return this.resultRepo.find({
      where: { matchedUserId: userId, approvalStatus: 'APPROVED' },
      relations: ['competition'],
      order: { createdAt: 'DESC' },
    });
  }

  async findAllResults(): Promise<CompetitionResult[]> {
    return this.resultRepo.find({ relations: ['competition'], order: { createdAt: 'DESC' } });
  }

  async findResultsByIds(ids: number[]): Promise<CompetitionResult[]> {
    if (!ids.length) return [];
    return this.resultRepo.find({ where: ids.map(id => ({ id })), relations: ['competition'] });
  }

  async findResultsByCompetitionId(competitionId: number): Promise<CompetitionResult[]> {
    return this.resultRepo.find({ where: { competitionId } });
  }

  async findOrCreateByName(name: string, platform?: string, region?: string, competitionScope?: string, startDate?: string): Promise<Competition> {
    const existing = await this.competitionRepo.findOne({ where: { name } });
    if (existing) return existing;

    const competitionType = competitionScope === 'national' ? 'NATIONAL' : competitionScope === 'local' ? 'REGIONAL' : 'NATIONAL';
    const competition = this.competitionRepo.create({ name, platform, region, competitionType, startDate });
    return this.competitionRepo.save(competition);
  }

  async reportInfo(competitionId: number, userId: number, dto: ReportCompetitionInfoDto): Promise<CompetitionInfoReport> {
    const competition = await this.findById(competitionId);
    // Strip fields already approved via a previous report
    const approvedReports = await this.infoReportRepo.find({ where: { competitionId: competition.id, approvalStatus: 'APPROVED' } });
    const lockedFields = new Set<string>();
    const reportableFields = ['name', 'platform', 'competitionType', 'region', 'venueName', 'startDate', 'endDate', 'posterUrl', 'noticeUrl', 'description'];
    for (const approved of approvedReports) {
      for (const f of reportableFields) {
        if ((approved as any)[f] != null && (approved as any)[f] !== '') lockedFields.add(f);
      }
    }
    const cleaned: any = { ...dto };
    for (const f of lockedFields) delete cleaned[f];
    const report = this.infoReportRepo.create({ competitionId: competition.id, userId, ...cleaned });
    return this.infoReportRepo.save(report) as unknown as Promise<CompetitionInfoReport>;
  }

  async findInfoReportsByCompetition(competitionId: number): Promise<CompetitionInfoReport[]> {
    return this.infoReportRepo.find({
      where: { competitionId },
      order: { createdAt: 'DESC' },
    });
  }

  async findAllPendingInfoReports(): Promise<CompetitionInfoReport[]> {
    return this.infoReportRepo.find({
      where: { approvalStatus: 'PENDING' },
      relations: ['competition'],
      order: { createdAt: 'ASC' },
    });
  }

  async findAllInfoReports(): Promise<CompetitionInfoReport[]> {
    return this.infoReportRepo.find({
      relations: ['competition'],
      order: { createdAt: 'DESC' },
    });
  }

  async reviewInfoReport(reportId: number, action: 'APPROVE' | 'REJECT', adminId: number, note?: string, pointValue?: number, corrections?: Record<string, any>): Promise<CompetitionInfoReport> {
    const report = await this.infoReportRepo.findOne({ where: { id: reportId } });
    if (!report) throw new NotFoundException('제보를 찾을 수 없습니다.');

    report.approvalStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    report.reviewedById = adminId;
    report.reviewedAt = new Date();
    if (note) report.adminNote = note;
    if (action === 'APPROVE') {
      if (pointValue) report.pointAwarded = pointValue;
      // Build update from report fields, then apply corrections on top
      const updateData: Partial<Competition> = {};
      const fields: (keyof Competition)[] = ['name', 'platform', 'competitionType', 'region', 'venueName', 'startDate', 'endDate', 'posterUrl', 'noticeUrl', 'description'];
      for (const f of fields) {
        if (report[f as keyof CompetitionInfoReport]) (updateData as any)[f] = report[f as keyof CompetitionInfoReport];
      }
      if (corrections) {
        for (const [k, v] of Object.entries(corrections)) {
          if (fields.includes(k as keyof Competition) && v !== undefined && v !== '') {
            (updateData as any)[k] = v;
          }
        }
      }
      if (Object.keys(updateData).length > 0) {
        await this.competitionRepo.update(report.competitionId, updateData);
      }
    }
    return this.infoReportRepo.save(report) as unknown as Promise<CompetitionInfoReport>;
  }

  async updateCompetition(id: number, data: Partial<Competition>): Promise<Competition> {
    const competition = await this.findById(id);
    Object.assign(competition, data);
    return this.competitionRepo.save(competition);
  }
}
