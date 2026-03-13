import { Controller, Post, Get, Put, UseGuards, Request, UploadedFile, UseInterceptors, Body, Param } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { SubmissionService } from './submission.service';
import { SubmitRecordDto } from './dto/submit-record.dto';

@Controller('submissions')
@UseGuards(JwtAuthGuard)
export class SubmissionController {
  constructor(private submissionService: SubmissionService) {}

  @Post('preview')
  @UseInterceptors(FileInterceptor('image', {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, cb) => cb(null, `${uuidv4()}${extname(file.originalname)}`),
    }),
  }))
  async preview(@Request() req, @UploadedFile() file: Express.Multer.File, @Body() body: any) {
    const imageUrl = file ? `/uploads/${file.filename}` : null;
    const ocrResult = await this.submissionService.preview(imageUrl, req.user.id, body.platform);
    const nameMatch = await this.submissionService.matchPlayerName(req.user.id, ocrResult);
    return { imageUrl, ocrResult, nameMatch };
  }

  @Post()
  @UseInterceptors(FileInterceptor('image', {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, cb) => cb(null, `${uuidv4()}${extname(file.originalname)}`),
    }),
  }))
  async submit(
    @Request() req,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: SubmitRecordDto,
  ) {
    const imageUrl = file ? `/uploads/${file.filename}` : null;
    return this.submissionService.submit(req.user.id, dto, imageUrl);
  }

  @Post('confirm')
  async confirm(@Request() req, @Body() body: any) {
    const dto: any = {
      eventCode: body.eventCode,
      gradeCode: body.gradeCode,
      ageGroup: body.ageGroup ? +body.ageGroup : undefined,
      rankNo: body.rankNo ? +body.rankNo : undefined,
      teamCount: body.teamCount ? +body.teamCount : undefined,
      competitionName: body.competitionName,
      myName: body.myName,
      platform: body.platform || undefined,
    };
    const ocrResult = body.ocrResult;
    const imageHash = body.imageHash;
    return this.submissionService.confirm(req.user.id, dto, body.imageUrl, ocrResult, imageHash);
  }

  @Get()
  getMySubmissions(@Request() req) {
    return this.submissionService.findByUserId(req.user.id);
  }

  @Get(':id')
  getSubmission(@Param('id') id: string) {
    return this.submissionService.findById(+id);
  }

  @Put(':id/correction')
  requestCorrection(@Param('id') id: string, @Request() req, @Body('corrections') corrections: Record<string, any>) {
    return this.submissionService.requestCorrection(+id, req.user.id, corrections);
  }
}
