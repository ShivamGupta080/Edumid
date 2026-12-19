import { Pool } from 'pg';
import { CardsService } from './cards.service';

/**
 * ID-card composition — a Design-Studio CATALOG design (migrations 0072/0073)
 * stores only the LOOK (`background`, `accent`, `category`, `catalog_key`) and
 * usually no `fields` layout. `composeCard` therefore rendered an EMPTY card
 * (`fields: []`, `photo: null`) on the student/parent ID-card screen.
 *
 * Rules pinned here:
 *  - no `fields` map → the canonical DEFAULT_DESIGN layout is used (never blank);
 *  - the design's own colours / size still win;
 *  - a design that DOES carry `fields` is used verbatim;
 *  - the class box resolves from `students.class_id → classes.name`, because the
 *    demo/real students do not carry the class inside `profile` JSONB.
 */
describe('CardsService — composeCard layout fallback (student/parent ID card)', () => {
  const CLIENT = 'c1111111-1111-4111-8111-111111111111';
  const STUDENT = '55555555-5555-4555-8555-555555555555';

  const student = {
    id: STUDENT,
    admission_no: 'DEMOADM001',
    roll_no: 1,
    full_name: 'Aarav Sharma',
    profile: { dob: '2010-04-12' },
    custom_fields: {},
    class_id: 'c1',
    class_name: 'Class 10-A',
  };

  function build(design: any) {
    const pool = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('FROM students s')) return Promise.resolve({ rows: [student] });
        if (sql.includes('FROM templates')) {
          return Promise.resolve({ rows: [{ id: 'tpl-1', name: 'Eco Green', latest_version: 1 }] });
        }
        if (sql.includes('FROM template_versions')) {
          return Promise.resolve({ rows: [{ design_json: design }] });
        }
        if (sql.includes('FROM photo_assets')) return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      }),
    };
    return new CardsService(pool as unknown as Pool);
  }

  it('catalog design WITHOUT a fields map → default layout, design colours kept', async () => {
    const svc = build({ background: '#219b79', accent: '#ffffff', catalog_key: 'eco-green' });
    const bundle: any = await svc.getCardBundle(CLIENT, STUDENT);
    const card = bundle.card;
    // look from the design
    expect(card.background).toBe('#219b79');
    expect(card.width).toBe(1050);
    // layout from the canonical default — never an empty card
    expect(card.fields.length).toBeGreaterThan(0);
    const byKey = Object.fromEntries(card.fields.map((f: any) => [f.key, f.text]));
    expect(byKey.name).toBe('Aarav Sharma');
    expect(byKey.admission_no).toBe('DEMOADM001');
    expect(byKey.roll_no).toBe('1');
    // class comes from students.class_id → classes.name
    expect(byKey.class).toBe('Class 10-A');
    // the image boxes exist too (photo needs an approved asset, QR always)
    expect(card.qr).toBeTruthy();
  });

  it('a design WITH a fields map is used verbatim (no default layout merged in)', async () => {
    const design = {
      width: 900,
      height: 600,
      background: '#1A237E',
      fields: { name: { x: 10, y: 20, size: 30 }, admission_no: { x: 10, y: 60, size: 18 } },
    };
    const svc = build(design);
    const bundle: any = await svc.getCardBundle(CLIENT, STUDENT);
    expect(bundle.card.width).toBe(900);
    expect(bundle.card.background).toBe('#1A237E');
    expect(bundle.card.fields.map((f: any) => f.key)).toEqual(['name', 'admission_no']);
  });
});
