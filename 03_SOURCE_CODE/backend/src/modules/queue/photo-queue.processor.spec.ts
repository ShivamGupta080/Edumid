import { PhotoQueueProcessor } from './photo-queue.processor';
import { PhotoJobRepo } from './photo-job.repo';
import { PhotoAiClient } from './photo-ai.client';
import { SchoolHoursGate } from './school-hours.gate';

describe('PhotoQueueProcessor', () => {
  const job = {
    id: 'job-1',
    data: { photoId: 'p-1', queue: 'single', originalPath: 'uploads/orig.jpg', clientId: 'c-1' },
  };

  function build(opts: { quality: 'ok' | 'review' }) {
    const pool = { query: jest.fn().mockResolvedValue({ rows: [{ id: 'p-1' }] }) };
    const jobRepo = { insert: jest.fn().mockResolvedValue({ id: 'jr-1' }), markSuccess: jest.fn(), markFailed: jest.fn(), markProcessing: jest.fn() } as unknown as PhotoJobRepo;
    const aiClient = { process: jest.fn().mockResolvedValue({ processedUrl: 'uploads/out.jpg', quality: opts.quality }) } as unknown as PhotoAiClient;
    const processor = new PhotoQueueProcessor(pool as any, jobRepo, aiClient, {} as any, new SchoolHoursGate('08:30', '15:30', 1, 2));
    return { pool, jobRepo, aiClient, processor };
  }

  it('marks photo_assets processing, then success + processed_url on quality=ok', async () => {
    const { pool, jobRepo, aiClient, processor } = build({ quality: 'ok' });
    await processor.handle(job as any);
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE photo_assets'), ['p-1', 'processing', null, null]);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE photo_assets'),
      ['p-1', 'success', 'uploads/out.jpg', null],
    );
    expect(aiClient.process).toHaveBeenCalledWith('p-1', 'uploads/orig.jpg');
    expect(jobRepo.markSuccess).toHaveBeenCalledWith('jr-1', 'uploads/out.jpg', expect.any(Number));
  });

  it('marks needs_review (not success) when quality=review — never auto-applied (C29)', async () => {
    const { pool, jobRepo, processor } = build({ quality: 'review' });
    await processor.handle(job as any);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE photo_assets'),
      ['p-1', 'needs_review', 'uploads/out.jpg', null],
    );
    // no call set ai_status = 'success' — uncertain results never auto-applied
    const successCalls = (pool.query as jest.Mock).mock.calls.filter((c: any[]) => c[1]?.[1] === 'success');
    expect(successCalls).toHaveLength(0);
    // processed but gated — job record still gets its success/duration
    expect(jobRepo.markSuccess).toHaveBeenCalled();
  });

  it('marks failed and rethrows on AI error so BullMQ retries with backoff', async () => {
    const pool = { query: jest.fn().mockResolvedValue({ rows: [] }) };
    const jobRepo = { insert: jest.fn().mockResolvedValue({ id: 'jr-1' }), markSuccess: jest.fn(), markFailed: jest.fn(), markProcessing: jest.fn() } as unknown as PhotoJobRepo;
    const aiClient = { process: jest.fn().mockRejectedValue(new Error('service down')) } as unknown as PhotoAiClient;
    const processor = new PhotoQueueProcessor(pool as any, jobRepo, aiClient, {} as any, new SchoolHoursGate('08:30', '15:30', 1, 2));
    await expect(processor.handle(job as any)).rejects.toThrow('service down');
    expect(jobRepo.markFailed).toHaveBeenCalledWith('jr-1', expect.stringContaining('service down'), expect.any(Number));
  });
});
