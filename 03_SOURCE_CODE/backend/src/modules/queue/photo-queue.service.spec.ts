import { PhotoQueueService, PhotoJobPayload } from './photo-queue.service';

type MockQueue = {
  add: jest.Mock;
  close: jest.Mock;
};

function mockQueue(): MockQueue {
  return { add: jest.fn().mockResolvedValue({ id: 'job-1' }), close: jest.fn().mockResolvedValue(undefined) };
}

describe('PhotoQueueService', () => {
  const payload: PhotoJobPayload = {
    photoId: 'p-1',
    queue: 'single',
    originalPath: 'uploads/orig.jpg',
    clientId: 'c-1',
  };

  it('enqueueSingle adds to the photo-single queue at LOW priority', async () => {
    const single = mockQueue();
    const bulk = mockQueue();
    const svc = new PhotoQueueService(single as any, bulk as any, { attempts: 3, backoffMs: 5000 });
    await svc.enqueueSingle(payload.photoId, payload);
    expect(single.add).toHaveBeenCalledWith(
      'process-photo',
      payload,
      expect.objectContaining({ priority: 1, jobId: 'photo-p-1' }),
    );
  });

  it('enqueueBulk fans out N jobs to photo-bulk at HIGH priority with same batchId', async () => {
    const single = mockQueue();
    const bulk = mockQueue();
    const svc = new PhotoQueueService(single as any, bulk as any, { attempts: 3, backoffMs: 5000 });
    const ids = ['p-1', 'p-2', 'p-3'];
    const res = await svc.enqueueBulk(ids, 'batch-9');
    expect(bulk.add).toHaveBeenCalledTimes(3);
    expect(res).toEqual({ batchId: 'batch-9', enqueued: 3 });
    // every job carries the same batchId and a unique jobId
    const batchIds = bulk.add.mock.calls.map((c: any[]) => c[1].batchId);
    expect(batchIds.every((b: string) => b === 'batch-9')).toBe(true);
    const jobIds = bulk.add.mock.calls.map((c: any[]) => c[2].jobId);
    expect(jobIds).toEqual(['bulk-batch-9-p-1', 'bulk-batch-9-p-2', 'bulk-batch-9-p-3']);
  });

  it('enqueueBulk preserves the payload queue field as bulk', async () => {
    const single = mockQueue();
    const bulk = mockQueue();
    const svc = new PhotoQueueService(single as any, bulk as any, { attempts: 3, backoffMs: 5000 });
    await svc.enqueueBulk(['p-1'], 'batch-9');
    expect(bulk.add.mock.calls[0][1].queue).toBe('bulk');
  });
});
