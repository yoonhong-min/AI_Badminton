import { Controller, Get, Post, Body, Param, Request, UseGuards, UseInterceptors, UploadedFiles } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CompetitionService } from './competition.service';
import { CreateCompetitionDto } from './dto/create-competition.dto';
import { ReportCompetitionInfoDto } from './dto/report-competition-info.dto';

@Controller('competitions')
@UseGuards(JwtAuthGuard)
export class CompetitionController {
  constructor(private competitionService: CompetitionService) {}

  @Get()
  findAll() {
    return this.competitionService.findAll();
  }

  @Get('my/results')
  getMyResults(@Request() req) {
    return this.competitionService.findResultsByUserId(req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.competitionService.findById(+id);
  }

  @Post()
  @UseInterceptors(FileFieldsInterceptor(
    [{ name: 'posterImage', maxCount: 1 }, { name: 'noticeImage', maxCount: 1 }],
    { storage: diskStorage({ destination: './uploads', filename: (req, file, cb) => cb(null, `${uuidv4()}${extname(file.originalname)}`) }) },
  ))
  create(
    @Body() body: any,
    @UploadedFiles() files: { posterImage?: Express.Multer.File[]; noticeImage?: Express.Multer.File[] },
    @Request() req,
  ) {
    const dto: CreateCompetitionDto = {
      name: body.name,
      platform: body.platform || undefined,
      competitionType: body.competitionType || undefined,
      region: body.region || undefined,
      venueName: body.venueName || undefined,
      startDate: body.startDate || undefined,
      endDate: body.endDate || undefined,
      description: body.description || undefined,
      posterUrl: files?.posterImage?.[0] ? `/uploads/${files.posterImage[0].filename}` : (body.posterUrl || undefined),
      noticeUrl: files?.noticeImage?.[0] ? `/uploads/${files.noticeImage[0].filename}` : (body.noticeUrl || undefined),
    };
    return this.competitionService.createCompetition(dto, req.user.id);
  }

  @Post(':id/report')
  @UseInterceptors(FileFieldsInterceptor(
    [{ name: 'posterImage', maxCount: 1 }, { name: 'noticeImage', maxCount: 1 }],
    { storage: diskStorage({ destination: './uploads', filename: (req, file, cb) => cb(null, `${uuidv4()}${extname(file.originalname)}`) }) },
  ))
  reportInfo(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFiles() files: { posterImage?: Express.Multer.File[]; noticeImage?: Express.Multer.File[] },
    @Request() req,
  ) {
    const dto: ReportCompetitionInfoDto = {
      name: body.name || undefined,
      platform: body.platform || undefined,
      competitionType: body.competitionType || undefined,
      region: body.region || undefined,
      venueName: body.venueName || undefined,
      startDate: body.startDate || undefined,
      endDate: body.endDate || undefined,
      description: body.description || undefined,
      posterUrl: files?.posterImage?.[0] ? `/uploads/${files.posterImage[0].filename}` : (body.posterUrl || undefined),
      noticeUrl: files?.noticeImage?.[0] ? `/uploads/${files.noticeImage[0].filename}` : (body.noticeUrl || undefined),
    };
    return this.competitionService.reportInfo(+id, req.user.id, dto);
  }

  @Get(':id/reports')
  getReports(@Param('id') id: string) {
    return this.competitionService.findInfoReportsByCompetition(+id);
  }
}
