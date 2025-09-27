import { Controller, Get, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AssessmentsService } from './assessments.service';
import { SubmissionResponseDto } from './dto/submit-assessment.dto';

interface SubmissionStatusDto {
  completed: boolean;
  completedAt?: Date;
  instrumentCodes: string[];
  result?: SubmissionResponseDto['result'];
}

@Controller('submissions')
export class SubmissionsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Get('me')
  async getMySubmission(@Req() req: Request): Promise<SubmissionStatusDto> {
    const token = req.cookies?.wx_openid_token ?? req.headers['x-wx-openid'];
    if (!token || typeof token !== 'string') {
      throw new UnauthorizedException('静默登录无效');
    }

    return this.assessmentsService.getSubmissionStatus(token);
  }
}
