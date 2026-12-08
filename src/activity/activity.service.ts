import { Injectable } from '@nestjs/common';
import { ActivityType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export interface ActivityPageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async log(
    userId: string,
    type: ActivityType,
    metadata: Prisma.InputJsonValue,
  ): Promise<void> {
    await this.prisma.activityLog.create({
      data: { userId, type, metadata },
    });
  }

  async logMovieWatched(
    userId: string,
    metadata: { movieId: string; movieTitle: string; reviewId?: string },
  ): Promise<void> {
    const existing = await this.prisma.activityLog.findFirst({
      where: {
        userId,
        type: ActivityType.movie_watched,
        metadata: { path: ['movieId'], equals: metadata.movieId },
      },
      select: { id: true },
    });
    if (existing) return;

    await this.log(userId, ActivityType.movie_watched, metadata);
  }

  async findForUser(
    userId: string,
    scope: 'all' | 'mine' | 'following' = 'all',
    page = 1,
    limit = DEFAULT_PAGE_SIZE,
  ) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, limit));
    const socialIds = await this.getSocialUserIds(userId);
    const empty = this.emptyPage(safePage, safeLimit);

    if (scope === 'mine') {
      const mine = await this.queryPage([userId], safePage, safeLimit);
      return { mine: mine.data, following: [], meta: { mine: mine.meta, following: empty.meta } };
    }

    if (scope === 'following') {
      const following = socialIds.length
        ? await this.queryPage(socialIds, safePage, safeLimit)
        : empty;
      return { mine: [], following: following.data, meta: { mine: empty.meta, following: following.meta } };
    }

    const [mine, following] = await Promise.all([
      this.queryPage([userId], safePage, safeLimit),
      socialIds.length ? this.queryPage(socialIds, safePage, safeLimit) : Promise.resolve(empty),
    ]);

    return {
      mine: mine.data,
      following: following.data,
      meta: { mine: mine.meta, following: following.meta },
    };
  }

  private emptyPage(page: number, limit: number) {
    return {
      data: [] as Awaited<ReturnType<ActivityService['queryPage']>>['data'],
      meta: { total: 0, page, limit, totalPages: 0 } satisfies ActivityPageMeta,
    };
  }

  private async getSocialUserIds(userId: string): Promise<string[]> {
    const [following, followers] = await Promise.all([
      this.prisma.userFollow.findMany({
        where: { followerId: userId },
        select: { followingId: true },
      }),
      this.prisma.userFollow.findMany({
        where: { followingId: userId },
        select: { followerId: true },
      }),
    ]);

    return [
      ...new Set([
        ...following.map((row) => row.followingId),
        ...followers.map((row) => row.followerId),
      ]),
    ];
  }

  private async queryPage(userIds: string[], page: number, limit: number) {
    const where = { userId: { in: userIds } };
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, name: true, username: true, image: true },
          },
        },
      }),
      this.prisma.activityLog.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      } satisfies ActivityPageMeta,
    };
  }
}
