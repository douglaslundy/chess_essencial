import type { GameStudyPlan } from '@xadrez/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';

import { z } from 'zod';

import { AccessTokenGuard, type AuthenticatedRequest } from '../auth/access-token.guard.js';
import { parseInput } from '../common/http/parse-input.js';
import { StudyPlanRepository, type StudyKind } from './study-plan.repository.js';

const isStudyKind = (kind: string): kind is StudyKind =>
  kind === 'exercise' || kind === 'game' || kind === 'opening';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bulkSchema = z.object({ itemIds: z.array(z.string().regex(UUID)).max(2000) }).strict();

@UseGuards(AccessTokenGuard)
@Controller()
export class StudyPlanController {
  constructor(private readonly plans: StudyPlanRepository) {}

  /** Study themes, 5 exercises and 3 library games for the player's weak points in this game. */
  @Get('games/:gameId/study-plan')
  async studyPlan(
    @Req() request: AuthenticatedRequest,
    @Param('gameId') gameId: string,
  ): Promise<GameStudyPlan> {
    const color = await this.plans.playerColor(gameId, request.auth.userId);
    if (!color) throw new NotFoundException('Partida não encontrada.');
    return this.plans.getOrCreate(gameId, request.auth.userId, color);
  }

  /** Ids the player already finished of one kind, the same on every device. */
  @Get('me/study-progress/:kind')
  async listDone(
    @Req() request: AuthenticatedRequest,
    @Param('kind') kind: string,
  ): Promise<string[]> {
    if (!isStudyKind(kind)) throw new UnprocessableEntityException('Item de estudo inválido.');
    return this.plans.doneOf(request.auth.userId, kind);
  }

  /** Bulk mark: moves the marks an older version kept only in the browser into the account. */
  @Post('me/study-progress/:kind')
  @HttpCode(204)
  async markManyDone(
    @Req() request: AuthenticatedRequest,
    @Param('kind') kind: string,
    @Body() body: unknown,
  ) {
    if (!isStudyKind(kind)) throw new UnprocessableEntityException('Item de estudo inválido.');
    const { itemIds } = parseInput(bulkSchema, body);
    await this.plans.markManyDone(request.auth.userId, kind, itemIds);
  }

  /** Marks an exercise as solved, or a library game, opening or trap as watched, for every device. */
  @Put('me/study-progress/:kind/:itemId')
  @HttpCode(204)
  async markDone(
    @Req() request: AuthenticatedRequest,
    @Param('kind') kind: string,
    @Param('itemId') itemId: string,
  ) {
    if (!isStudyKind(kind) || !UUID.test(itemId)) {
      throw new UnprocessableEntityException('Item de estudo inválido.');
    }
    await this.plans.markDone(request.auth.userId, kind, itemId);
  }
}
