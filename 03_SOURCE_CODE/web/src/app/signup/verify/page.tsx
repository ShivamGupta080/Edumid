'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { maskMobile } from '@/lib/signup-spec';
import { useOtpTimer, OTP_MSG } from '@/lib/otp';
import '../signup.css';

/**
 * EdumID OTP + email verification (spec v2 section 6).
 *
 * REAL: POST /auth/verify-otp { code } and POST /auth/verify-email { token },
 * both authenticated by the RESTRICTED token from signup (MR-3). The mobile
 * and token arrive via sessionStorage set by the vendor wizard; if the user
 * lands here directly without them, we degrade to a mobile-prompt fallback so
 * the screen never blanks.
 *
 * DEMO/DEV: the backend returns _dev.otpCode / _dev.emailToken in dev builds.
 * We surface them only as a clearly-marked dev hint and prefill when present —
 * they are never part of the production contract.
 */

export default function VerifyPage() {
  const router = useRouter();

  const [mobile, setMobile] = useState<string>('');
  const [token, setToken] = useState<string>('');
  const [userId, setUserId] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [devOtp, setDevOtp] = useState<string>('');
  const [devEmailToken, setDevEmailToken] = useState<string>('');

  // OTP entry
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpDone, setOtpDone] = useState(false);

  // Resend + expiry (§6.1/§6.3 shared ladder + 5-minute window)
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const timer = useOtpTimer();
  const { cooldown, expiryLeft } = timer;
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  // Email
  const [emailDone, setEmailDone] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const masked = useMemo(() => maskMobile(mobile), [mobile]);

  /* hydrate from sessionStorage + query params (email link) */
  useEffect(() => {
    const m = sessionStorage.getItem('edumid.signup.mobile') ?? '';
    const t = sessionStorage.getItem('edumid.signup.token') ?? '';
    const u = sessionStorage.getItem('edumid.signup.userId') ?? '';
    const e = sessionStorage.getItem('edumid.signup.email') ?? '';
    const dOtp = sessionStorage.getItem('edumid.signup.devOtp') ?? '';
    setMobile(m);
    setToken(t);
    setUserId(u);
    setEmail(e);
    setDevOtp(dOtp);
    // Email-verification link: ?type=email&token=<opaque> — parse client-side
    // (avoids a Suspense boundary for useSearchParams in the App Router).
    try {
      const q = new URLSearchParams(window.location.search);
      const qType = q.get('type');
      const qToken = q.get('token');
      if (qType === 'email' && qToken) {
        setDevEmailToken(qToken);
        if (t) void verifyEmailToken(t, qToken);
      }
    } catch {
      /* no query string; the email flow simply waits for the link click */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* countdowns are managed by useOtpTimer (§6.1/§6.3 shared ladder) */

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  function setDigit(i: number, v: string) {
    const d = v.replace(/\D/g, '');
    if (d.length > 1) {
      // paste of a full code
      const code = d.slice(0, 6);
      setDigits(code.split('').concat(Array(6 - code.length).fill('')));
      const last = Math.min(code.length, 5);
      inputs.current[last]?.focus();
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[i] = d;
      return next;
    });
    if (d && i < 5) inputs.current[i + 1]?.focus();
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const code = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (code.length) {
      e.preventDefault();
      setDigits(code.split('').concat(Array(6 - code.length).fill('')));
      inputs.current[Math.min(code.length, 5) - 1]?.focus();
    }
  }

  async function verifyOtp() {
    const code = digits.join('');
    if (code.length !== 6) {
      setOtpError('Enter the 6-digit code.');
      return;
    }
    if (expiryLeft <= 0) {
      setOtpError(OTP_MSG.expired);
      return;
    }
    setOtpBusy(true);
    setOtpError(null);
    try {
      await api.verifyOtp(token, code);
      setOtpDone(true);
    } catch (err: any) {
      // §6: exact spec message with the remaining attempts; never a raw
      // server message that could leak retry policy.
      if (attemptsLeft <= 1) {
        setAttemptsLeft(0);
        setOtpError(OTP_MSG.tooMany);
      } else {
        setAttemptsLeft((n) => n - 1);
        setOtpError(OTP_MSG.incorrect(attemptsLeft - 1));
      }
    } finally {
      setOtpBusy(false);
    }
  }

  async function resend() {
    if (cooldown > 0) {
      setResendMsg(`You can request a new code in ${fmt(cooldown)}.`);
      return;
    }
    // Spec 6.3 cooldown ladder: 30s, 60s, 120s, 300s.
    timer.resend();
    setAttemptsLeft(5);
    setResendMsg('A new code has been sent.');
  }

  async function verifyEmailToken(authToken: string, emailToken: string) {
    setEmailBusy(true);
    setEmailError(null);
    try {
      await api.verifyEmail(authToken, emailToken);
      setEmailDone(true);
    } catch (err: any) {
      setEmailError(err?.message || 'Email verification failed. Use the link in your inbox.');
    } finally {
      setEmailBusy(false);
    }
  }

  function changeMobile() {
    // Allowed during signup (spec 6.2); discard the pending OTP.
    sessionStorage.removeItem('edumid.signup.mobile');
    sessionStorage.removeItem('edumid.signup.token');
    router.push('/signup/vendor');
  }

  const allVerified = otpDone && emailDone;

  return (
    <div className="auth" data-theme="dark">
      <div className="auth-page">
        <aside className="auth-aside">
          <div className="auth-brand">
            <div className="auth-brand-mark">E</div>
            <div>
              <div className="auth-brand-name">EdumID</div>
              <div className="auth-brand-sub">Account verification</div>
            </div>
          </div>
          <div>
            <h2>Verify your account</h2>
            <p>
              Signup yields a PENDING account with a restricted token. Verify
              your mobile and email to complete registration; no data access
              until approval and activation.
            </p>
          </div>
          <div className="auth-aside-foot">OTP is an authentication method, never an approval method.</div>
        </aside>

        <main className="auth-main">
          <div className="auth-panel">
            {allVerified ? (
              <div className="auth-result">
                <div className="auth-result-row">
                  <span className="auth-chip auth-chip-success">Verified</span>
                  <span className="auth-chip auth-chip-info">Pending approval</span>
                </div>
                <h2 className="auth-title" style={{ fontSize: 20, marginTop: 16 }}>
                  Mobile and email verified
                </h2>
                <p className="auth-sub">
                  Your vendor application is now <strong>Submitted</strong> and
                  enters the review / assignment queue. You cannot log in or see
                  any data until it is approved and your account is active.
                </p>
                <div className="auth-actions">
                  <button className="auth-btn" type="button" onClick={() => router.push('/signup/status')}>
                    Track application
                  </button>
                  <button className="auth-btn-ghost auth-btn" type="button" onClick={() => router.push('/login')}>
                    Go to login
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="auth-panel-head">
                  <p className="auth-eyebrow">Verification</p>
                  <h2 className="auth-title">Verify your mobile number</h2>
                  <p className="auth-sub">
                    An OTP was sent to <span className="auth-masked">{masked}</span>
                    {email && <> and a verification link to <strong>{email}</strong></>}.
                  </p>
                </div>

                {!mobile && (
                  <div className="auth-alert auth-alert-error">
                    <div>
                      No pending signup found in this session. Please{' '}
                      <a href="/signup/vendor">start a vendor registration</a> first.
                    </div>
                  </div>
                )}

                <div className="auth-section">
                  <h3 className="auth-section-title">Mobile OTP</h3>
                  <div className="auth-otp-boxes" role="group" aria-label="One-time code">
                    {digits.map((d, i) => (
                      <input
                        key={i}
                        ref={(el) => {
                          inputs.current[i] = el;
                        }}
                        className={'auth-otp-box' + (d ? ' filled' : '') + (otpError ? ' invalid' : '')}
                        inputMode="numeric"
                        maxLength={6}
                        value={d}
                        autoComplete={i === 0 ? 'one-time-code' : 'off'}
                        aria-label={`Digit ${i + 1}`}
                        onChange={(e) => setDigit(i, e.target.value)}
                        onPaste={onPaste}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
                        }}
                      />
                    ))}
                  </div>
                  {devOtp && (
                    <p className="auth-hint">
                      DEV HINT (backend dev-only field, not in production): your
                      OTP is <strong>{devOtp}</strong>.
                    </p>
                  )}
                  <div className="auth-resend">
                    <button className="auth-btn-text" type="button" onClick={resend} disabled={cooldown > 0}>
                      Resend OTP
                    </button>
                    {cooldown > 0 && <span className="auth-count">{fmt(cooldown)}</span>}
                    <span className="auth-count" style={{ marginLeft: 'auto' }}>
                      Expires in {fmt(expiryLeft)}
                    </span>
                  </div>
                  <button className="auth-btn-text" type="button" onClick={changeMobile}>
                    Change mobile number
                  </button>
                  {resendMsg && <p className="auth-help">{resendMsg}</p>}
                  {otpError && (
                    <div className="auth-alert auth-alert-error">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 15h-2v-2h2Zm0-4h-2V7h2Z" fill="currentColor" />
                      </svg>
                      <div>{otpError}</div>
                    </div>
                  )}
                  {otpDone && (
                    <div className="auth-alert auth-alert-success">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-2 14-4-4 1.4-1.4L10 13.2l6.6-6.6L18 8l-8 8Z" fill="currentColor" />
                      </svg>
                      <div>Mobile number verified.</div>
                    </div>
                  )}
                  <div className="auth-actions">
                    <button className="auth-btn" type="button" onClick={verifyOtp} disabled={otpBusy || !token || !mobile}>
                      {otpBusy ? 'Verifying...' : 'Verify OTP'}
                    </button>
                  </div>
                </div>

                <div className="auth-section">
                  <h3 className="auth-section-title">Email verification</h3>
                  {emailDone ? (
                    <div className="auth-alert auth-alert-success">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-2 14-4-4 1.4-1.4L10 13.2l6.6-6.6L18 8l-8 8Z" fill="currentColor" />
                      </svg>
                      <div>Email verified.</div>
                    </div>
                  ) : (
                    <div className="auth-alert" style={{ background: 'var(--info-container)', color: 'var(--info)' }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z" fill="currentColor" />
                      </svg>
                      <div>
                        Click the verification link sent to{' '}
                        <strong>{email || 'your email'}</strong>. The link is valid
                        for 10 minutes (spec 6.1). If it does not arrive, check
                        spam or resend from the signup flow.
                      </div>
                    </div>
                  )}
                  {devEmailToken && !emailDone && (
                    <p className="auth-hint">
                      DEV HINT (dev-only): <a href={`/signup/verify?type=email&token=${devEmailToken}`}>open the email link</a>.
                    </p>
                  )}
                  {emailError && <div className="auth-alert auth-alert-error">{emailError}</div>}
                  {emailBusy && <p className="auth-help">Verifying email...</p>}
                </div>

                <p className="auth-foot">
                  <a href="/signup/vendor">Back to registration</a> ·{' '}
                  <a href="/login">Login</a>
                </p>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
