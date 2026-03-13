import { Controller, Get, Post, Put, Body, Param, UseGuards, Request, UseInterceptors, UploadedFiles } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';
import { AdminService } from './admin.service';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { ReviewCompetitionReportDto } from './dto/review-competition-report.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('submissions/pending')
  getPendingSubmissions() {
    return this.adminService.getPendingSubmissions();
  }

  @Get('submissions')
  getAllSubmissions() {
    return this.adminService.getAllSubmissions();
  }

  @Put('submissions/:id/review')
  reviewSubmission(@Param('id') id: string, @Body() dto: ReviewSubmissionDto, @Request() req) {
    return this.adminService.reviewSubmission(+id, dto, req.user.id);
  }

  @Post('submissions/:id/reocr')
  reOcrSubmission(@Param('id') id: string) {
    return this.adminService.reOcrSubmission(+id);
  }

  @Get('users')
  getAllUsers() {
    return this.adminService.getAllUsers();
  }

  @Get('virtual-users')
  getVirtualUsers() {
    return this.adminService.getVirtualUsers();
  }

  @Post('virtual-users/:id/link')
  linkVirtualUser(@Param('id') id: string, @Body('userId') userId: number) {
    return this.adminService.linkVirtualUser(+id, userId);
  }

  @Post('virtual-users/merge')
  mergeVirtualUsers(@Body('fromId') fromId: number, @Body('toId') toId: number) {
    return this.adminService.mergeVirtualUsers(fromId, toId);
  }

  @Post('users/:id/badge')
  grantBadge(@Param('id') id: string, @Body('badgeCode') badgeCode: string) {
    return this.adminService.grantBadge(+id, badgeCode);
  }

  @Post('users/:id/points')
  adjustPoints(@Param('id') id: string, @Body('value') value: number, @Body('reason') reason: string) {
    return this.adminService.adjustPoints(+id, value, reason);
  }

  @Get('competitions')
  getAllCompetitions() {
    return this.adminService.getAllCompetitions();
  }

  @Put('competitions/:id')
  @UseInterceptors(FileFieldsInterceptor(
    [{ name: 'posterImage', maxCount: 1 }, { name: 'noticeImage', maxCount: 1 }],
    { storage: diskStorage({ destination: './uploads', filename: (req, file, cb) => cb(null, `${uuidv4()}${extname(file.originalname)}`) }) },
  ))
  updateCompetition(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFiles() files: { posterImage?: Express.Multer.File[]; noticeImage?: Express.Multer.File[] },
  ) {
    const data = { ...body };
    if (files?.posterImage?.[0]) data.posterUrl = `/uploads/${files.posterImage[0].filename}`;
    if (files?.noticeImage?.[0]) data.noticeUrl = `/uploads/${files.noticeImage[0].filename}`;
    return this.adminService.updateCompetition(+id, data);
  }

  @Put('submissions/:id/correction/review')
  reviewCorrection(
    @Param('id') id: string,
    @Body('action') action: 'APPROVE' | 'REJECT',
    @Body('note') note: string,
    @Request() req,
  ) {
    return this.adminService.reviewCorrection(+id, action, req.user.id, note);
  }

  @Put('submissions/:id/edit')
  directEdit(@Param('id') id: string, @Body('corrections') corrections: Record<string, any>) {
    return this.adminService.directEdit(+id, corrections);
  }

  @Get('competition-reports')
  getCompetitionReports() {
    return this.adminService.getCompetitionReports();
  }

  @Put('competition-reports/:id/review')
  reviewCompetitionReport(@Param('id') id: string, @Body() dto: ReviewCompetitionReportDto, @Request() req) {
    return this.adminService.reviewCompetitionReport(+id, dto, req.user.id);
  }
}
