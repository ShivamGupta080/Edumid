import { buildVcardPage, INVALID_LINK_PAGE } from './vcard-page';
import { VCARD_DESIGNS, themeFor } from './vcard-page-designs';
import { qrSvgUri } from './vcard-page-qr';

/** A full-form staff bundle (every school-configurable detail filled). */
function fullBundle() {
  return {
    data: {
      kind: 'staff',
      person: {
        name: 'shivam',
        role: 'school_admin',
        staff_id: '39688f54-d030-4adb-aefe-0762db8faf31',
        email: 'shivam@demo.edumid',
        photo_url: 'https://cdn.edumid.example/students/shivam.jpg',
      },
      school: {
        name: 'EdumID Demo Public School',
        logo_url: '',
        primary_color: '#00696e',
        profile: {
          name: 'EdumID Demo Public School',
          logoData: 'data:image/svg+xml;base64,UEhQ',
          brandColor: '#0f766e',
          tagline: 'Learn · Grow · Lead',
          about: 'Demo school ka full digital V-card setup.',
          hero: 'Hero banner text',
          heroVideo: 'https://www.youtube.com/watch?v=3vxNO1PzY6o',
          youtube: 'https://youtube.com/@edumid-demo',
          principalSign: 'data:image/png;base64,U0lH',
          social: [
            ['yt', 'YouTube', 'https://youtube.com/@edumid-demo'],
            ['ig', 'Instagram', 'https://instagram.com/edumid-demo'],
          ],
          gallery: [
            ['🏫', 'Campus', 'Main building & classrooms'],
            ['📚', 'Library', '5,000+ books'],
          ],
          facilities: [
            ['🎓', 'Foundational Education', 'Age-appropriate concepts'],
            ['🧪', 'Qualified Staff', 'Expert care and guidance'],
            ['🔬', 'Science Labs', 'Physics + computer labs', 'https://cdn.edumid.example/services/labs.jpg'],
          ],
          mapUrl: 'https://maps.google.com/?q=EdumID%20Demo%20Public%20School',
          photoGallery: [
            'https://cdn.edumid.example/gallery/g1.jpg',
            'https://cdn.edumid.example/gallery/g2.jpg',
          ],
          stores: [
            ['Prime Store', 'School essentials', 'https://edumid.example/store/prime', 'https://cdn.edumid.example/stores/prime.png'],
            ['Tuck Shop', 'Snacks & stationery', 'https://edumid.example/store/tuck'],
          ],
          hours: [
            ['Monday', '07:00 AM - 12:00 PM'],
            ['Sunday', 'Closed'],
          ],
          feeQr: 'data:image/png;base64,UVJDT0RF',
          upiId: 'edumid-demo@upi',
          feeAmount: '5000',
          paymentLink: 'https://pay.edumid.example/demo',
          contact: {
            email: 'info@demo.edumid',
            phone: '+919****9999',
            address: 'India, Mumbai',
          },
          testimonials: [
            ['Rohit', 'Class 10', 'Great school, caring teachers!'],
            ['Anita', 'Parent', 'The digital V-Card makes sharing so easy.'],
          ],
        },
      },
      fields: [
        { key: 'name', text: 'shivam' },
        { key: 'role', text: 'school_admin' },
        { key: 'staff_id', text: '39688f54-d030-4adb-aefe-0762db8faf31' },
      ],
      verification_url: '/api/v1/identity/vcard/TOKEN',
    },
  };
}

describe('buildVcardPage (public digital V-card page design)', () => {
  it('renders the full form-settings-allowed detail set on a full-form bundle', () => {
    const html = buildVcardPage(fullBundle() as never);
    // Playing YouTube hero (embed, autoplay), not a bare link.
    expect(html).toContain('youtube.com/embed/3vxNO1PzY6o');
    expect(html).toContain('autoplay=1');
    expect(html).not.toContain('youtube.com/watch?v=3vxNO1PzY6o');
    // Big logo + school name + tagline.
    expect(html).toContain('EdumID Demo Public School');
    expect(html).toContain('96px;height:96px');
    expect(html).toContain('Learn · Grow · Lead');
    // Person block.
    expect(html).toContain('shivam');
    expect(html).toContain('school_admin');
    expect(html).toContain('shivam@demo.edumid');
    // Every form-allowed detail section.
    expect(html).toContain('info@demo.edumid');      // contact
    expect(html).toContain('Foundational Education'); // facilities
    expect(html).toContain('07:00 AM - 12:00 PM');    // business hours
    expect(html).toContain('edumid-demo@upi');        // fee
    expect(html).toContain('Campus');                 // gallery
    expect(html).toContain('Principal signature');    // signature
    expect(html).toContain('Verify this card');       // verify CTA
    expect(html).toContain('YouTube');                // social chip
    // Reference vCard-SaaS features (student photo + save contact + share + testimonials).
    expect(html).toContain('cdn.edumid.example/students/shivam.jpg'); // student photo
    expect(html).toContain('124px;height:124px');     // featured avatar
    expect(html).toContain('✓');                      // verification badge on the photo
    expect(html).toContain('data:text/vcard');        // save-contact (.vcf) download
    expect(html).toContain('Save contact');
    expect(html).toContain('Share on WhatsApp');      // share row
    expect(html).toContain('Copy link');
    expect(html).toContain('Testimonials');           // testimonials section
    expect(html).toContain('Great school, caring teachers!');
    // New reference-template sections: location map, photo gallery, EdumID stores.
    expect(html).toContain('google.com/maps');        // location map (embed)
    expect(html).toContain('output=embed');
    expect(html).toContain('School Gallery');         // real-photo gallery
    expect(html).toContain('cdn.edumid.example/gallery/g1.jpg');
    expect(html).toContain('EdumID Stores');          // stores with Visit buttons
    expect(html).toContain('Prime Store');
    expect(html).toContain('Visit');
    // Service images: custom image wins, default SVG fills the no-image ones.
    expect(html).toContain('cdn.edumid.example/services/labs.jpg'); // custom override
    expect(html).toContain('data:image/svg+xml;utf8'); // default service SVG present
    const serviceSvg = decodeURIComponent(
      (html.match(/data:image\/svg\+xml;utf8,[^"']+/)?.[0] ?? '').split(',')[1] ?? '',
    );
    expect(serviceSvg).toContain('<svg');
    // Scan-to-verify QR (offline-safe SVG data URI, brand-colored modules).
    expect(html).toContain('Scan to verify');
    expect(html).toContain('data:image/svg+xml');
    // Mandatory "Powered by EdumID" footer + brand links (YT/IG/FB/Web/Play Store).
    expect(html).toContain('Powered by EdumID');
    expect(html).toContain('youtube.com/@EdumID');
    expect(html).toContain('instagram.com/edumid');
    expect(html).toContain('facebook.com/edumid');
    expect(html).toContain('edumid.in');
    expect(html).toContain('play.google.com/store/apps/details?id=com.edumid.edumid_app');
    expect(html).toContain('Tamper-proof ID');
    // Design enhancement: the brand band carries the design's pattern texture
    // (the school-brand fallback uses the dots pattern).
    expect(html).toContain('radial-gradient(rgba(255,255,255,.32) 1.5px');
  });

  it('honest-empty: sections hide when the school config has no value', () => {
    const html = buildVcardPage({
      data: {
        kind: 'student',
        person: { name: 'Demo Student', admission_no: 'DEMO-STD-0001' },
        school: { name: 'Demo School', profile: {} },
        fields: [],
        verification_url: '/api/v1/verify-card/T',
      },
    } as never);
    expect(html).toContain('Demo Student');
    expect(html).toContain('Demo School');
    expect(html).toContain('🏫'); // placeholder logo
    // Absent sections must not render.
    expect(html).not.toContain('youtube.com/embed');
    expect(html).not.toContain('Our Services');
    expect(html).not.toContain('Business Hours');
    expect(html).not.toContain('Fee info');
    expect(html).not.toContain('Contact</div>');
    // New sections honest-empty: no map, no photo gallery, no stores.
    expect(html).not.toContain('google.com/maps');
    expect(html).not.toContain('School Gallery');
    expect(html).not.toContain('EdumID Stores');
    // Honest-empty: no student photo and no testimonials when the school set none.
    expect(html).not.toContain('124px;height:124px');
    expect(html).not.toContain('Testimonials');
    // The "Powered by EdumID" footer is MANDATORY branding — it must render
    // even when the school configured nothing (school brand owns the page,
    // EdumID owns the signature).
    expect(html).toContain('Powered by EdumID');
    expect(html).toContain('play.google.com/store/apps/details?id=com.edumid.edumid_app');
  });

  it('escapes untrusted values (no raw <script> from a name)', () => {
    const html = buildVcardPage({
      data: {
        kind: 'student',
        person: { name: '<script>alert(1)</script>' },
        school: { name: '<b>X</b>', profile: { heroVideo: 'https://www.youtube.com/watch?v=3vxNO1PzY6o' } },
        fields: [],
        verification_url: '',
      },
    } as never);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<b>X</b>');
    // No verification_url → the QR block honest-empty hides (nothing to encode).
    expect(html).not.toContain('Scan to verify');
  });

  it('INVALID_LINK_PAGE is the friendly invalid-link page (HTTP 200 body)', () => {
    expect(INVALID_LINK_PAGE).toContain('Link invalid or expired');
    expect(INVALID_LINK_PAGE).toContain('<!doctype html>');
  });
});

describe('parametrized 100-design V-Card system (t1–t100)', () => {
  it('catalog: exactly 100 designs t1..t100, every one resolvable through themeFor', () => {
    expect(VCARD_DESIGNS).toHaveLength(100);
    expect(VCARD_DESIGNS[0].id).toBe('t1');
    expect(VCARD_DESIGNS[99].id).toBe('t100');
    expect(new Set(VCARD_DESIGNS.map((d) => d.id)).size).toBe(100);
    for (const d of VCARD_DESIGNS) {
      const t = themeFor(d.id, '');
      expect(t.accent).toBe(d.pal.brand);
      expect(t.accentDark).toBe(d.pal.dark);
      expect(t.gold).toBe(d.pal.gold);
      expect(t.shape).toBe(d.shape);
      expect(t.layout).toBe(d.layout);
      expect(t.pattern.length).toBeGreaterThan(10);
    }
  });

  it('restyles the WHOLE page: t1 and t50 render different palette, pattern and page background', () => {
    const bundle = (tpl: string) => ({
      data: {
        kind: 'student',
        person: { name: 'S', admission_no: 'A1' },
        school: { name: 'School', profile: { tpl } },
        fields: [],
        verification_url: '',
      },
    });
    const t1 = buildVcardPage(bundle('t1') as never);
    const t50 = buildVcardPage(bundle('t50') as never);
    const d1 = themeFor('t1', '');
    const d50 = themeFor('t50', '');
    expect(d1.accent).not.toBe(d50.accent);
    // both designs restyle the band palette + pattern + page background.
    expect(t1).toContain(d1.accent);
    expect(t50).toContain(d50.accent);
    expect(t1).toContain(d1.pattern);
    expect(t50).toContain(d50.pattern);
    expect(t1).toContain(`background:${d1.pageBg}`);
    expect(t50).toContain(`background:${d50.pageBg}`);
    // the two renders differ.
    expect(t1).not.toBe(t50);
  });

  it('QR: baseUrl produces a scan-to-verify QR (brand-colored SVG data URI) with the school logo overlaid in the center', () => {
    const html = buildVcardPage({
      data: {
        kind: 'student',
        person: { name: 'S', admission_no: 'A1', photo_url: 'https://cdn.example/s.jpg' },
        school: { name: 'School', logo_url: 'https://cdn.example/logo.png', profile: {} },
        fields: [],
        verification_url: '/api/v1/identity/vcard/TOKEN',
      },
    } as never, { baseUrl: 'https://edumid-production.up.railway.app' });
    // The QR block renders as an offline-safe SVG data URI.
    expect(html).toContain('Scan to verify');
    expect(html).toContain('data:image/svg+xml');
    // Advanced feature: the school logo sits in the QR center.
    expect(html).toContain('cdn.example/logo.png');
  });

  it('qrSvgUri: builds a valid SVG data URI and encodes its input into distinct module matrices', () => {
    const a = qrSvgUri('https://edumid-production.up.railway.app/api/v1/identity/vcard/TOKEN', '#00696e');
    const b = qrSvgUri('https://edumid-production.up.railway.app/api/v1/identity/vcard/OTHER');
    expect(a.startsWith('data:image/svg+xml')).toBe(true);
    expect(b.startsWith('data:image/svg+xml')).toBe(true);
    const svg = decodeURIComponent(a.split(',')[1]);
    expect(svg).toContain('<svg');
    expect(svg).toContain('<path');
    expect(svg).toContain('#00696e'); // brand-colored modules
    // Different input text -> different module matrix (the QR actually encodes it).
    expect(a).not.toBe(b);
  });

  it('unknown/empty tpl falls back to the school brand color (white-label default)', () => {
    const html = buildVcardPage({
      data: {
        kind: 'student',
        person: { name: 'S' },
        school: { name: 'School', primary_color: '#123456', profile: {} },
        fields: [],
        verification_url: '',
      },
    } as never);
    expect(html).toContain('#123456'); // school brand owns the band
    expect(html).toContain('radial-gradient(rgba(255,255,255,.32) 1.5px'); // fallback dots
  });
});
