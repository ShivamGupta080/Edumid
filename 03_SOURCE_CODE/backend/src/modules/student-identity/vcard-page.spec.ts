import { buildVcardPage, INVALID_LINK_PAGE } from './vcard-page';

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
            phone: '+919999999999',
            address: 'India, Mumbai',
          },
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
    // Mandatory "Powered by EdumID" footer + brand links (YT/IG/FB/Web/Play Store).
    expect(html).toContain('Powered by EdumID');
    expect(html).toContain('youtube.com/@EdumID');
    expect(html).toContain('instagram.com/edumid');
    expect(html).toContain('facebook.com/edumid');
    expect(html).toContain('edumid.in');
    expect(html).toContain('play.google.com/store/apps/details?id=com.edumid.edumid_app');
    expect(html).toContain('Tamper-proof ID');
    // Design enhancement: the brand band carries the prototype's dot-grid texture.
    expect(html).toContain('radial-gradient(rgba(255,255,255,.10) 1px');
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
  });

  it('INVALID_LINK_PAGE is the friendly invalid-link page (HTTP 200 body)', () => {
    expect(INVALID_LINK_PAGE).toContain('Link invalid or expired');
    expect(INVALID_LINK_PAGE).toContain('<!doctype html>');
  });
});
