'use client';

import { useState } from 'react';
import { APPLICATION_ID, IN_MOBILE, normalizeIndianMobile } from '@/lib/signup-spec';
import { useOtpTimer, OTP_MSG, fmtCountdown } from '@/lib/otp';
import '../signup.css';

/**
 * EdumID application tracking (spec v2 section 7) + status timeline (§3.2).
 *
 * Flow (spec 7.2): applicant enters Application ID (VA-YYMM-XXXXXX) + mobile →
 * an OTP is sent (purpose: tracking) even if the pair does not match, and the
 * same neutral screen is shown either way. After the OTP, only the allowed
 * fields are shown (status, last updated, next-step text, applicant message,
 * requested corrections) — never internal remarks, reviewers or risk flags.
 *
 * REAL vs DEMO: there is no /applications/track/* endpoint on the backend yet,
 * so the OTP step and the status payload are DEMO (clearly marked). The ID
 * format and the field allow-list still match the spec, so wiring the real
 * endpoint later is a drop-in change.
 */

/** §3.2 application state machine (linear spine). */
const SPINE: { key: string; label: string; desc: string }[] = [
  { key: 'draft', label: 'Draft', desc: 'Registration started, nothing verified.' },
  { key: 'otp_pending', label: 'OTP Pending', desc: 'Mobile not yet verified.' },
  { key: 'submitted', label: 'Submitted', desc: 'Application received.' },
  { key: 'pending_assignment', label: 'Pending Assignment / Main Vendor Approval', desc: 'Routed to a review queue.' },
  { key: 'under_review', label: 'Under Review', desc: 'Application is being reviewed.' },
  { key: 'approved', label: 'Approved', desc: 'Approved; role and hierarchy assigned.' },
  { key: 'awaiting_activation', label: 'Awaiting Activation', desc: 'Account provisioned; activation pending.' },
  { key: 'active', label: 'Active', desc: 'Account active. You can now log in.' },
];

/** Branch / terminal states outside the linear spine. */
const BRANCH: Record<string, { label: string; desc: string }> = {
  rejected: { label: 'Rejected', desc: 'The application was not approved. See the applicant-visible message below.' },
  on_hold: { label: 'On Hold', desc: 'The application is temporarily on hold. Follow the instructions or contact support.' },
  info_requested: { label: 'Information Requested', desc: 'More information is needed. Edit the requested fields and resubmit.' },
  suspended: { label: 'Suspended', desc: 'The account is suspended. Contact your administrator.' },
};

interface DemoApp {
  id: string;
  mobile: string;
  state: string;
  updated: string;
  nextStep: string;
  message: string;
  corrections?: string[];
}

const DEMO_APPS: DemoApp[] = [
  {
    id: 'VA-2601-8F3K2M', mobile: '9876543210', state: 'active', updated: '27 Nov 2026',
    nextStep: 'You can now log in to your vendor dashboard.',
    message: 'Your account is active.',
  },
  {
    id: 'VA-2603-4T7Q9P', mobile: '9812345678', state: 'pending_assignment', updated: '27 Nov 2026',
    nextStep: 'Awaiting assignment to the appropriate review queue.',
    message: 'Your application will be assigned for review.',
  },
  {
    id: 'VA-2603-2M5N8R', mobile: '9123456780', state: 'under_review', updated: '26 Nov 2026',
    nextStep: 'Being reviewed by the assigned reviewer.',
    message: 'Your application is being reviewed.',
  },
  {
    id: 'VA-2603-9C1D4E', mobile: '9988776655', state: 'info_requested', updated: '25 Nov 2026',
    nextStep: 'Provide the requested corrections and resubmit.',
    message: 'We need a clear copy of your business proof.',
    corrections: ['business_proof', 'owner_photo_id'],
  },
];

function spineIndex(state: string): number {
  if (state === 'rejected' || state === 'on_hold' || state === 'info_requested' || state === 'suspended') {
    return -1;
  }
  return SPINE.findIndex((s) => s.key === state);
}

export default function StatusPage() {
  const [appId, setAppId] = useState('');
  const [mobile, setMobile] = useState('');
  const [phase, setPhase] = useState<'entry' | 'otp' | 'result'>('entry');
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [app, setApp] = useState<DemoApp | null>(null);
  const [demo, setDemo] = useState(false);
  const timer = useOtpTimer();
  const { cooldown, expiryLeft } = timer;

  function requestOtp() {
    setError(null);
    const id = appId.trim().toUpperCase();
    const m = normalizeIndianMobile(mobile);
    if (!APPLICATION_ID.test(id)) {
      setError('Enter a valid Application ID (VA-YYMM-XXXXXX).');
      return;
    }
    if (!IN_MOBILE.test(m)) {
      setError('Enter a valid registered mobile number.');
      return;
    }
    // DEMO/TODO: backend /applications/track/request does not exist. A real
    // implementation would POST and show the SAME neutral screen regardless of
    // whether the pair matches (spec 7.2 — no existence leak).
    setPhase('otp');
    timer.start();
  }

  /** Branch/terminal state (Rejected / On Hold / etc.) for the current app. */
  const branchState = app ? BRANCH[app.state] : undefined;

  function verifyOtp() {
    setError(null);
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code.');
      return;
    }
    if (expiryLeft <= 0) {
      setError(OTP_MSG.expired);
      return;
    }
    setOtpBusy(true);
    // DEMO/TODO: POST /applications/track/verify once the endpoint exists.
    const found = DEMO_APPS.find((a) => a.id === appId.trim().toUpperCase() && a.mobile === normalizeIndianMobile(mobile));
    setApp(found ?? null);
    setDemo(true);
    setPhase('result');
    setOtpBusy(false);
  }

  return (
    <div className="auth" data-theme="dark">
      <div className="auth-page">
        <aside className="auth-aside">
          <div className="auth-brand">
            <div className="auth-brand-mark">E</div>
            <div>
              <div className="auth-brand-name">EdumID</div>
              <div className="auth-brand-sub">Application tracking</div>
            </div>
          </div>
          <div>
            <h2>Track your application</h2>
            <p>
              Enter your Application ID and registered mobile. We send an OTP
              even if the pair does not match, so nothing reveals whether an
              application exists.
            </p>
          </div>
          <div className="auth-aside-foot">
            Shown: status, last updated, next step, applicant message, requested corrections.
          </div>
        </aside>

        <main className="auth-main">
          <div className="auth-panel">
            {phase === 'entry' && (
              <>
                <div className="auth-panel-head">
                  <p className="auth-eyebrow">Application Tracking</p>
                  <h2 className="auth-title">Track your application</h2>
                  <p className="auth-sub">
                    Enter the Application ID from your confirmation SMS / email and
                    your registered mobile number.
                  </p>
                </div>
                <div className="auth-track-form">
                  <label className="auth-field">
                    <span className="auth-label">Application ID</span>
                    <input
                      className="auth-input"
                      placeholder="VA-YYMM-XXXXXX"
                      value={appId}
                      onChange={(e) => setAppId(e.target.value.toUpperCase())}
                    />
                  </label>
                  <label className="auth-field">
                    <span className="auth-label">Registered Mobile Number</span>
                    <input
                      className="auth-input"
                      placeholder="10-digit mobile"
                      inputMode="numeric"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                    />
                  </label>
                  <button className="auth-btn" type="button" onClick={requestOtp}>
                    Track application
                  </button>
                </div>
                {error && <div className="auth-alert auth-alert-error">{error}</div>}
                <p className="auth-hint">
                  DEMO/TODO: the tracking OTP endpoint is not built yet; the
                  status below is sample data.
                </p>
                <p className="auth-foot">
                  <a href="/signup">Create an account</a> · <a href="/login">Login</a>
                </p>
              </>
            )}

            {phase === 'otp' && (
              <>
                <div className="auth-panel-head">
                  <p className="auth-eyebrow">Verify</p>
                  <h2 className="auth-title">Enter the verification code</h2>
                  <p className="auth-sub">
                    An OTP was sent to the registered mobile for application{' '}
                    <strong>{appId.trim().toUpperCase()}</strong>.
                  </p>
                </div>
                <label className="auth-field">
                  <span className="auth-label">6-digit OTP</span>
                  <input
                    className="auth-input"
                    style={{ letterSpacing: '.4em', fontVariantNumeric: 'tabular-nums' }}
                    placeholder="______"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </label>
                <div className="auth-resend" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <button className="auth-btn-text" type="button" onClick={() => { setOtp(''); timer.resend(); }} disabled={cooldown > 0}>
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                  </button>
                  <span className="auth-count">
                    {expiryLeft > 0 ? `Expires in ${fmtCountdown(expiryLeft)}` : OTP_MSG.expired}
                  </span>
                </div>
                {error && <div className="auth-alert auth-alert-error">{error}</div>}
                <div className="auth-actions">
                  <button className="auth-btn-ghost auth-btn" type="button" onClick={() => setPhase('entry')}>Back</button>
                  <span className="auth-spacer" />
                  <button className="auth-btn" type="button" onClick={verifyOtp} disabled={otpBusy}>
                    {otpBusy ? 'Verifying...' : 'Verify & show status'}
                  </button>
                </div>
              </>
            )}

            {phase === 'result' && (
              <>
                <div className="auth-panel-head">
                  <p className="auth-eyebrow">Application Status</p>
                  <h2 className="auth-title">{appId.trim().toUpperCase()}</h2>
                </div>

                {demo && (
                  <div className="auth-banner auth-banner-warn">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M12 2 1 21h22L12 2Zm1 14h-2v2h2Zm0-7h-2v5h2Z" fill="currentColor" />
                    </svg>
                    <div>
                      <strong>DEMO data:</strong> the tracking endpoint is not
                      built yet, so this shows sample statuses. Wire
                      /applications/track/verify to show real data.
                    </div>
                  </div>
                )}

                {!app ? (
                  <div className="auth-alert">
                    <div>
                      No application found for that ID + mobile pair. We keep the
                      screen identical whether the pair matches or not (spec 7.2),
                      so please double-check and contact support if it persists.
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="auth-result">
                      <div className="auth-result-row">
                        <span className="auth-result-code">{app.id}</span>
                        <span className={'auth-chip ' + (app.state === 'active' ? 'auth-chip-success' : app.state === 'rejected' || app.state === 'suspended' ? 'auth-chip-danger' : app.state === 'info_requested' ? 'auth-chip-warn' : 'auth-chip-info')}>
                          {BRANCH[app.state]?.label ?? SPINE.find((s) => s.key === app.state)?.label ?? app.state}
                        </span>
                      </div>
                      <div className="auth-safe">
                        <h3>Safe fields (spec 7.2)</h3>
                        <ul className="auth-safe-list">
                          <li><span>Status</span><span>{BRANCH[app.state]?.label ?? SPINE.find((s) => s.key === app.state)?.label ?? app.state}</span></li>
                          <li><span>Last updated</span><span>{app.updated}</span></li>
                          <li><span>Next step</span><span>{app.nextStep}</span></li>
                          <li><span>Applicant message</span><span>{app.message}</span></li>
                          {app.corrections && (
                            <li><span>Requested corrections</span><span>{app.corrections.join(', ')}</span></li>
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="auth-section">
                      <h3 className="auth-section-title">Application timeline (spec 3.2)</h3>
                      {spineIndex(app.state) >= 0 ? (
                        <ol className="auth-timeline">
                          {SPINE.map((s, i) => {
                            const cur = i === spineIndex(app.state);
                            const done = i < spineIndex(app.state);
                            return (
                              <li key={s.key} className={'auth-state' + (done ? ' done' : '') + (cur ? ' current' : '')}>
                                <span className="auth-state-dot" aria-hidden="true">
                                  {done ? '✓' : cur ? '●' : ''}
                                </span>
                                <div className="auth-state-label">
                                  {s.label}
                                  {cur && <span className="auth-state-current">Current</span>}
                                </div>
                                <div className="auth-state-desc">{s.desc}</div>
                              </li>
                            );
                          })}
                        </ol>
                      ) : (
                        <ol className="auth-timeline">
                          {SPINE.map((s, i) => {
                            const done = i < spineIndex('awaiting_activation') || (app.state === 'active');
                            return (
                              <li key={s.key} className={'auth-state' + (done ? ' done' : '') + (branchState && s.key === 'submitted' ? ' current' : '')}>
                                <span className="auth-state-dot" aria-hidden="true">{done ? '✓' : ''}</span>
                                <div className="auth-state-label">{s.label}</div>
                                <div className="auth-state-desc">{s.desc}</div>
                              </li>
                            );
                          })}
                          <li className="auth-state current">
                            <span className="auth-state-dot" aria-hidden="true">●</span>
                            <div className="auth-state-label">
                              {branchState?.label}
                              <span className="auth-state-current">Current</span>
                            </div>
                            <div className="auth-state-desc">{branchState?.desc}</div>
                          </li>
                        </ol>
                      )}
                    </div>
                  </>
                )}

                <div className="auth-actions">
                  <button className="auth-btn-ghost auth-btn" type="button" onClick={() => { setPhase('entry'); setOtp(''); setApp(null); }}>
                    Track another
                  </button>
                  <span className="auth-spacer" />
                  <a className="auth-btn-text" href="/login">Go to login</a>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
