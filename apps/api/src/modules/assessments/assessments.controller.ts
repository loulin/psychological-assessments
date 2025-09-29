import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { AssessmentsService } from './assessments.service';
import { AssessmentSummaryDto } from './dto/assessment-summary.dto';
import type { SubmitAssessmentDto } from './dto/submit-assessment.dto';
import { SubmissionResponseDto } from './dto/submit-assessment.dto';

const instrumentCodeSchema = z.enum(['MHC', 'SAS', 'SDS', 'SCL90']);

@Controller('assessments')
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Get()
  listAssessments(@Req() req: Request): AssessmentSummaryDto[] {
    const token = req.cookies?.wx_openid_token ?? req.headers['x-wx-openid'];
    if (!token) {
      throw new UnauthorizedException('静默登录失效或未授权');
    }

    return this.assessmentsService
      .listAvailableInstruments()
      .map((summary) => Object.assign(new AssessmentSummaryDto(), summary));
  }

  @Post(':code/submissions')
  async submitAssessment(
    @Param('code') codeParam: string,
    @Req() req: Request,
    @Body() body: SubmitAssessmentDto
  ): Promise<SubmissionResponseDto> {
    const token = req.cookies?.wx_openid_token ?? req.headers['x-wx-openid'];
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException('静默登录失效或未授权');
    }

    const code = instrumentCodeSchema.parse(codeParam.toUpperCase());
    return this.assessmentsService.submitAssessment(code, token, body);
  }

  @Delete(':code/submissions/me')
  @HttpCode(204)
  async resetAssessment(@Param('code') codeParam: string, @Req() req: Request): Promise<void> {
    const token = req.cookies?.wx_openid_token ?? req.headers['x-wx-openid'];
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException('静默登录失效或未授权');
    }

    const code = instrumentCodeSchema.parse(codeParam.toUpperCase());
    await this.assessmentsService.resetSubmission(code, token);
  }
}
