import { NotFoundException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const prisma = {
    notification: {
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const service = new NotificationsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not create a second unread follow notification from the same person', async () => {
    prisma.notification.findFirst.mockResolvedValue({ id: 'existing' });

    await service.createFollowNotification('recipient', 'actor');

    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('creates a follow notification when there is no unread one', async () => {
    prisma.notification.findFirst.mockResolvedValue(null);

    await service.createFollowNotification('recipient', 'actor');

    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: {
        userId: 'recipient',
        actorId: 'actor',
        type: NotificationType.user_followed,
      },
    });
  });

  it('refuses to dismiss a notification that belongs to someone else', async () => {
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(service.dismiss('owner', 'missing')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.notification.delete).not.toHaveBeenCalled();
  });

  it('deletes only the owner notification', async () => {
    prisma.notification.findFirst.mockResolvedValue({ id: 'note-1' });

    await service.dismiss('owner', 'note-1');

    expect(prisma.notification.delete).toHaveBeenCalledWith({ where: { id: 'note-1' } });
  });

  it('clears read notifications for that user only', async () => {
    await service.dismissRead('owner');

    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'owner', readAt: { not: null } },
    });
  });
});
