import { TeacherService } from './teacher.service';

/**
 * Teacher catalogue reads — `products` and `social-cards` (T21/T22/T23).
 * Both were honest-empty (`meta.available:false`) because no backing table
 * existed; the seed migration 0086 adds the tables + real rows, so these
 * specs prove the services return real rows (and stay honest when empty).
 * Mock pg pool only — no live DB.
 */
describe('TeacherService (products · social-cards catalog)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[] } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rows ? r.rows.length : 0 };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const teacher = { sub: 'user-1', role: 'teacher', vendor: null, client: 'client-1' } as any;

  function build(pool: any) {
    const notif = { list: jest.fn(async () => ({ data: { unread: 0, notifications: [] } })) };
    const attendance = { bulkMark: jest.fn() };
    const formSettings = { entityDoc: jest.fn() };
    return new TeacherService(pool as any, notif as any, attendance as any, formSettings as any);
  }

  describe('products', () => {
    it('returns published product rows from the products table', async () => {
      const pool = mockPool([
        (sql) =>
          sql.includes('FROM products')
            ? {
                rows: [
                  { id: 1, name: 'Laminated ID Card', price: '₹80 / card', description: 'Standard card', features: ['Laminated'], emoji: '🪪', is_new: false, expiry: null },
                  { id: 2, name: 'Smart NFC ID Card', price: '₹120 / card', description: 'NFC card', features: ['NFC'], emoji: '💳', is_new: true, expiry: null },
                ],
              }
            : undefined,
      ]);
      const svc = build(pool);
      const res: any = await svc.products();
      expect(res.data).toHaveLength(2);
      expect(res.data[0].name).toBe('Laminated ID Card');
      expect(res.data[0].price).toBe('₹80 / card');
      expect(res.data[1].isNew).toBe(true);
      expect(res.meta.available).toBe(true);
    });

    it('answers honest empty when the catalogue has no published rows', async () => {
      const pool = mockPool();
      const svc = build(pool);
      const res: any = await svc.products();
      expect(res.data).toEqual([]);
      expect(res.meta.available).toBe(false);
    });
  });

  describe('socialCards', () => {
    it('returns the caller school recognition cards, client-scoped', async () => {
      const pool = mockPool([
        (sql) =>
          sql.includes('FROM social_cards')
            ? {
                rows: [
                  { id: 'c1', card_type: 'achievement', title: 'Subject Topper', who: 'Mr. Rajesh Kumar', sub: 'Mathematics · Class 6', emoji: '📘', created_at: new Date() },
                ],
              }
            : undefined,
      ]);
      const svc = build(pool);
      const res: any = await svc.socialCards(teacher);
      expect(res.data).toHaveLength(1);
      expect(res.data[0].title).toBe('Subject Topper');
      expect(res.data[0].who).toBe('Mr. Rajesh Kumar');
      expect(pool.calls[0].params).toContain('client-1');
    });

    it('answers honest empty when the school has no recognition cards', async () => {
      const pool = mockPool();
      const svc = build(pool);
      const res: any = await svc.socialCards(teacher);
      expect(res.data).toEqual([]);
      expect(res.meta.available).toBe(false);
    });
  });
});
