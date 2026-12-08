import { Injectable } from '@nestjs/common';
import { ActivityType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const FEED_LIMIT = 30;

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
    limit = FEED_LIMIT,
  ) {
    const socialIds = await this.getSocialUserIds(userId);

    if (scope === 'mine') {
      return { mine: await this.queryByUsers([userId], limit), following: [] };
    }

    if (scope === 'following') {
      return {
        mine: [],
        following: socialIds.length ? await this.queryByUsers(socialIds, limit) : [],
      };
    }

    const [mine, following] = await Promise.all([
      this.queryByUsers([userId], limit),
      socialIds.length ? this.queryByUsers(socialIds, limit) : Promise.resolve([]),
    ]);

    return { mine, following };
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

  private queryByUsers(userIds: string[], limit: number) {
    return this.prisma.activityLog.findMany({
      where: { userId: { in: userIds } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: {
          select: { id: true, name: true, username: true, image: true },
        },
      },
    });
  }
}
