import { ActivityType } from '@prisma/client';
import { ActivityService } from './activity.service';

describe('ActivityService', () => {
  const prisma = {
    activityLog: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    userFollow: {
      findMany: jest.fn(),
    },
  };
  const service = new ActivityService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not log the same watched movie twice', async () => {
    prisma.activityLog.findFirst.mockResolvedValue({ id: 'existing' });

    await service.logMovieWatched('user-1', {
      movieId: 'movie-1',
      movieTitle: 'Insomnia',
    });

    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });

  it('logs a watched movie when it is the first time', async () => {
    prisma.activityLog.findFirst.mockResolvedValue(null);

    await service.logMovieWatched('user-1', {
      movieId: 'movie-1',
      movieTitle: 'Insomnia',
    });

    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        type: ActivityType.movie_watched,
        metadata: { movieId: 'movie-1', movieTitle: 'Insomnia' },
      },
    });
  });

  it('loads your activity and your network activity in separate queries', async () => {
    prisma.userFollow.findMany
      .mockResolvedValueOnce([{ followingId: 'friend' }])
      .mockResolvedValueOnce([{ followerId: 'partner' }]);
    prisma.activityLog.findMany.mockImplementation(async ({ where }) => {
      const ids = where.userId.in as string[];
      return ids.map((userId) => ({ id: userId, userId }));
    });
    prisma.activityLog.count.mockImplementation(async ({ where }) => {
      return (where.userId.in as string[]).length;
    });

    const result = await service.findForUser('me', 'all');

    expect(prisma.activityLog.findMany).toHaveBeenCalledTimes(2);
    expect(result.mine.map((item) => item.userId)).toEqual(['me']);
    expect(result.following.map((item) => item.userId).sort()).toEqual(['friend', 'partner']);
  });
});
