import { BadRequestException, ConflictException } from '@nestjs/common';
import { MoviesService } from './movies.service';

describe('MoviesService.bulkCreate', () => {
  const service = new MoviesService({} as never, {} as never, {} as never, {} as never);

  it('counts added movies and reports the ones already in the list', async () => {
    jest
      .spyOn(service, 'create')
      .mockRejectedValueOnce(new ConflictException('Este filme já está na lista'))
      .mockResolvedValueOnce({ id: 'movie-2', title: 'Oppenheimer' } as never);

    const result = await service.bulkCreate('user-1', [
      { title: 'Insomnia' },
      { title: 'Oppenheimer' },
    ]);

    expect(result.added).toHaveLength(1);
    expect(result.added[0].title).toBe('Oppenheimer');
    expect(result.skipped).toEqual([
      { title: 'Insomnia', reason: 'Este filme já está na lista' },
    ]);
  });

  it('still fails when the error is not a duplicate', async () => {
    jest.spyOn(service, 'create').mockRejectedValueOnce(new BadRequestException('Título inválido'));

    await expect(service.bulkCreate('user-1', [{ title: 'Sem nome' }])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
