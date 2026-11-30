import { PhotoJobRepo, NewPhotoJob } from './photo-job.repo';

describe('PhotoJobRepo', () => {
  function mockPool() {
    const query = jest.fn();
    return { query, rows: query.mockResolvedValue({ rows: [{ id: 'job-1' }], rowCount: 1 }) };
  }

  it('insert issues an INSERT with queue, status=queued, attempts=0', async () => {
    const pool = mockPool() as any;
    const repo = new PhotoJobRepo(pool);
    const job: NewPhotoJob = { photoId: 'p-1', queue: 'bulk', batchId: 'b-9' };
    await repo.insert(job);
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('INSERT INTO photo_jobs');
    expect(pool.query.mock.calls[0][1]).toEqual(['p-1', 'b-9', 'bulk']);
  });

  it('markSuccess sets status=success, processed_url, duration_ms', async () => {
    const pool = mockPool() as any;
    const repo = new PhotoJobRepo(pool);
    await repo.markSuccess('job-1', 'uploads/out.jpg', 1234);
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain("status = 'success'");
    expect(sql).toContain('processed_url');
    expect(sql).toContain('duration_ms');
    expect(pool.query.mock.calls[0][1]).toEqual(['job-1', 'uploads/out.jpg', 1234]);
  });

  it('markFailed sets status=failed, error, attempts', async () => {
    const pool = mockPool() as any;
    const repo = new PhotoJobRepo(pool);
    await repo.markFailed('job-1', 'no face detected', 2);
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain("status = 'failed'");
    expect(sql).toContain('error');
    expect(pool.query.mock.calls[0][1]).toEqual(['job-1', 'no face detected', 2]);
  });

  it('markProcessing sets status=processing', async () => {
    const pool = mockPool() as any;
    const repo = new PhotoJobRepo(pool);
    await repo.markProcessing('job-1');
    expect(pool.query.mock.calls[0][0]).toContain("status = 'processing'");
  });

  it('restore sets status=restored', async () => {
    const pool = mockPool() as any;
    const repo = new PhotoJobRepo(pool);
    await repo.restore('job-1');
    expect(pool.query.mock.calls[0][0]).toContain("status = 'restored'");
  });
});
