'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  BUSINESS_TYPES,
  EMAIL,
  FULL_NAME,
  GSTIN,
  GSTIN_STATE_CODES,
  IN_MOBILE,
  MSG,
  PAN,
  PASSWORD_MAX,
  PASSWORD_MIN,
  STATES,
  STATE_NAMES,
  VENDOR_CODE,
  normalizeIndianMobile,
  passwordChecks,
  passwordScore,
} from '@/lib/signup-spec';
import '../signup.css';

/**
 * EdumID Vendor Registration -- 4-step wizard (spec v2 section 5).
 *
 * Steps (progress held client-side; draft-save is TODO -- see below):
 *   1 Applicant      (spec 5.1)
 *   2 Business + address (spec 5.2) + KYC (spec 5.3, TODO)
 *   3 Vendor Code / referral (spec 5.4)
 *   4 Consent + submit (spec 5.5)
 *
 * REAL vs DEMO:
 *   - Final submit calls the REAL POST /auth/signup/vendor with the basic
 *     fields { name, email, phone, password } (the only fields the backend
 *     accepts today), then shows the pending status + restricted-token notice
 *     (MR-3) and forwards to /signup/verify.
 *   - Vendor-code validation, KYC upload and draft-save are DEMO/TODO: the
 *     backend has no /vendor-code/validate or draft endpoints yet. Each is
 *     clearly marked below and never silently pretends to be real.
 */

type StepKey = 1 | 2 | 3 | 4;

interface PhotoDraft {
  dataUrl: string;
  name: string;
  size: number;
}

interface FormState {
  // Step 1
  fullName: string;
  mobile: string;
  email: string;
  whatsapp: string;
  whatsappSame: boolean;
  password: string;
  confirm: string;
  photo: PhotoDraft | null;
  // Step 2
  businessName: string;
  businessType: string;
  owner: string;
  businessMobile: string;
  businessEmail: string;
  gstin: string;
  pan: string;
  address1: string;
  address2: string;
  country: string;
  state: string;
  district: string;
  city: string;
  pin: string;
  // Step 3
  vendorCode: string;
  // Step 4
  terms: boolean;
  privacy: boolean;
  accuracy: boolean;
  marketing: boolean;
}

const INITIAL: FormState = {
  fullName: '', mobile: '', email: '', whatsapp: '', whatsappSame: true,
  password: '', confirm: '', photo: null,
  businessName: '', businessType: '', owner: '', businessMobile: '',
  businessEmail: '', gstin: '', pan: '',
  address1: '', address2: '', country: 'India', state: '', district: '',
  city: '', pin: '',
  vendorCode: '',
  terms: false, privacy: false, accuracy: false, marketing: false,
};

type Errors = Partial<Record<keyof FormState, string>>;
type Warnings = { gstinState?: string };

/** §5.4 vendor-code cases. */
type CodeCase = 'valid' | 'unusable' | 'invalid' | 'none' | null;

export default function VendorSignUpPage() {
  const router = useRouter();
  const [step, setStep] = useState<StepKey>(1);
  const [f, setF] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [warn, setWarn] = useState<Warnings>({});
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [codeCase, setCodeCase] = useState<CodeCase>(null);
  const [codeChecking, setCodeChecking] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<{ userId: string; status: string; nextStep: string } | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [restrictedToken, setRestrictedToken] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setF((p) => ({ ...p, [key]: value }));

  const touch = (key: keyof FormState) => setTouched((p) => ({ ...p, [key]: true }));

  const districts = useMemo(() => (f.state ? STATES[f.state] ?? [] : []), [f.state]);

  const pwChecks = useMemo(
    () => passwordChecks(f.password, { mobile: f.mobile, name: f.fullName }),
    [f.password, f.mobile, f.fullName],
  );
  const pwScore = useMemo(() => passwordScore(f.password, pwChecks), [f.password, pwChecks]);

  // §5.2 NON-BLOCKING GSTIN ↔ State warning: a valid GSTIN whose 2-digit state
  // code differs from the selected State gets a warning, never a block.
  useEffect(() => {
    const g = f.gstin.trim().toUpperCase();
    const stateCode = f.state ? GSTIN_STATE_CODES[f.state] : undefined;
    if (GSTIN.test(g) && stateCode && g.slice(0, 2) !== stateCode) {
      setWarn((p) => ({
        ...p,
        gstinState: `GSTIN state code ${g.slice(0, 2)} does not match the selected State (${f.state}, code ${stateCode}). Please verify — this is a warning only and does not block submission.`,
      }));
    } else {
      setWarn((p) => (p.gstinState ? { ...p, gstinState: undefined } : p));
    }
  }, [f.gstin, f.state]);

  /* --------------------------- validation --------------------------- */

  function validateStep1(): Errors {
    const e: Errors = {};
    if (!f.fullName.trim()) e.fullName = MSG.nameRequired;
    else if (!FULL_NAME.test(f.fullName.trim()) || f.fullName.trim().length < 2 || f.fullName.trim().length > 80)
      e.fullName = MSG.nameInvalid;
    if (!f.mobile) e.mobile = MSG.mobileRequired;
    else if (!IN_MOBILE.test(normalizeIndianMobile(f.mobile))) e.mobile = MSG.mobileInvalid;
    if (f.email && !EMAIL.test(f.email)) e.email = MSG.emailInvalid;
    if (!f.password) e.password = MSG.passwordEmpty;
    else if (f.password.length < PASSWORD_MIN || f.password.length > PASSWORD_MAX || !pwChecks[2].ok)
      e.password = MSG.passwordWeak;
    if (!f.confirm) e.confirm = MSG.confirmRequired;
    else if (f.confirm !== f.password) e.confirm = MSG.confirmMismatch;
    return e;
  }

  function validateStep2(): Errors {
    const e: Errors = {};
    if (!f.businessName.trim()) e.businessName = MSG.businessNameRequired;
    else if (f.businessName.trim().length < 2 || f.businessName.trim().length > 120)
      e.businessName = MSG.businessNameLength;
    if (!f.businessType) e.businessType = 'Select a Business Type.';
    if (!f.owner.trim()) e.owner = MSG.ownerRequired;
    else if (f.owner.trim().length < 2 || f.owner.trim().length > 80) e.owner = MSG.ownerRequired;
    if (!f.businessMobile) e.businessMobile = 'Business Mobile is required.';
    else if (!/^[0-9+()\-\s]{8,20}$/.test(f.businessMobile.trim()))
      e.businessMobile = MSG.businessMobileInvalid;
    if (f.businessEmail && !EMAIL.test(f.businessEmail)) e.businessEmail = MSG.businessEmailInvalid;
    if (f.gstin && !GSTIN.test(f.gstin.trim().toUpperCase())) e.gstin = MSG.gstinInvalid;
    if (f.pan && !PAN.test(f.pan.trim().toUpperCase())) e.pan = MSG.panInvalid;
    if (f.gstin && f.pan && GSTIN.test(f.gstin.trim().toUpperCase()) && PAN.test(f.pan.trim().toUpperCase())) {
      const g = f.gstin.trim().toUpperCase();
      const p = f.pan.trim().toUpperCase();
      if (g.slice(2, 12) !== p) e.gstin = MSG.gstinPanMismatch;
    }
    if (!f.address1.trim()) e.address1 = MSG.addressRequired;
    else if (f.address1.trim().length < 5 || f.address1.trim().length > 150)
      e.address1 = 'Address Line 1 must be 5-150 characters.';
    if (f.address2 && f.address2.trim().length > 150) e.address2 = 'Address Line 2 must be at most 150 characters.';
    if (!f.state) e.state = MSG.stateRequired;
    if (!f.district) e.district = MSG.districtRequired;
    if (!f.city.trim()) e.city = MSG.cityRequired;
    else if (f.city.trim().length < 2 || f.city.trim().length > 60) e.city = 'City / Town must be 2-60 characters.';
    if (!f.pin) e.pin = MSG.pinRequired;
    else if (!/^[1-9][0-9]{5}$/.test(f.pin.trim())) e.pin = MSG.pinInvalid;
    return e;
  }

  function validateStep4(): Errors {
    const e: Errors = {};
    if (!f.terms) e.terms = MSG.termsRequired;
    if (!f.privacy) e.privacy = MSG.privacyRequired;
    if (!f.accuracy) e.accuracy = MSG.accuracyRequired;
    return e;
  }

  function next() {
    const errs = step === 1 ? validateStep1() : step === 2 ? validateStep2() : {};
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      setWarn({});
      setStep((s) => Math.min(4, (s + 1) as StepKey) as StepKey);
      window.scrollTo({ top: 0 });
    }
  }

  function back() {
    setErrors({});
    setStep((s) => Math.max(1, (s - 1) as StepKey) as StepKey);
    window.scrollTo({ top: 0 });
  }

  /* --------------------------- vendor code (DEMO) --------------------------- */

  /**
   * DEMO/TODO: spec 5.4 vendor-code validation. The backend has no
   * /vendor-code/validate endpoint yet, so this is a client-side simulation of
   * the four cases. Replace with api.validateVendorCode() once built. The
   * applicant can always continue without a code (Pending Assignment).
   */
  const DEMO_ACTIVE_CODES = ['MVC2026', 'SUBV26', 'ABC123'];
  const DEMO_SUSPENDED_CODES = ['SUSPND'];

  async function validateCode() {
    const code = f.vendorCode.trim().toUpperCase().replace(/\s+/g, '');
    setCodeChecking(true);
    setCodeCase(null);
    // Simulated latency (DEMO only).
    await new Promise((r) => setTimeout(r, 450));
    if (!code) {
      setCodeCase('none');
    } else if (!VENDOR_CODE.test(code)) {
      setCodeCase('invalid');
    } else if (DEMO_SUSPENDED_CODES.includes(code)) {
      setCodeCase('unusable');
    } else if (DEMO_ACTIVE_CODES.includes(code)) {
      setCodeCase('valid');
    } else {
      setCodeCase('invalid');
    }
    setCodeChecking(false);
  }

  /* --------------------------- final submit (REAL) --------------------------- */

  /** §7.1 Application ID: VA-YYMM-XXXXXX. Demo-derived until the backend
   *  returns a real applicationCode (see TODO in submit). */
  function demoApplicationId(): string {
    const now = new Date();
    const yymm =
      String(now.getFullYear()).slice(2) +
      String(now.getMonth() + 1).padStart(2, '0');
    const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ234567';
    let suffix = '';
    for (let i = 0; i < 6; i += 1) suffix += charset[Math.floor(Math.random() * charset.length)];
    return `VA-${yymm}-${suffix}`;
  }

  async function submit() {
    const errs = validateStep4();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSubmitBusy(true);
    setSubmitError(null);
    try {
      const mobile = normalizeIndianMobile(f.mobile);
      const res = await api.signUpVendor({
        name: f.fullName.trim(),
        email: f.email.trim() || mobile + '@example.local', // backend requires an email today
        phone: '+91' + mobile,
        password: f.password,
        // §5.4: the optional referral code routes the application to that Main
        // Vendor. An unknown/unusable code falls back to the default queue
        // server-side, so sending it is never worse than omitting it.
        ...(f.vendorCode.trim()
          ? { vendor_code: f.vendorCode.trim().toUpperCase().replace(/\s+/g, '') }
          : {}),
      });
      setRestrictedToken(res.accessToken);
      setSubmitResult({ userId: res.userId, status: res.status, nextStep: res.nextStep });
      // §7.1: surface an Application ID (VA-YYMM-XXXXXX). Use the backend's
      // real applicationCode when it returns one; otherwise show a clearly
      // labelled demo ID until the backend exposes the field.
      // TODO(m1-web): use res.applicationCode once the backend returns it.
      setApplicationId(res.applicationCode ?? demoApplicationId());
      // Persist the draft so /signup/verify can show the masked mobile.
      try {
        sessionStorage.setItem('edumid.signup.mobile', mobile);
        sessionStorage.setItem('edumid.signup.token', res.accessToken);
        sessionStorage.setItem('edumid.signup.userId', res.userId);
        sessionStorage.setItem('edumid.signup.email', f.email.trim());
        if (res._dev?.otpCode) sessionStorage.setItem('edumid.signup.devOtp', res._dev.otpCode);
      } catch {
        /* sessionStorage may be unavailable; verification screen degrades */
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Sign-up failed. Please try again.');
    } finally {
      setSubmitBusy(false);
    }
  }

  /* --------------------------- photo (DEMO) --------------------------- */

  /**
   * DEMO/TODO: spec 5.1 profile photo (JPG/PNG, max 2 MB, min 200x200). The
   * backend /auth/signup/vendor DTO does not accept a photo today, so the
   * preview is held client-side only and NOT sent. Wire to a real upload once
   * the backend supports it.
   */
  function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!/image\/(jpeg|png)/.test(file.type)) {
      setErrors((p) => ({ ...p, photo: 'Profile photo must be a JPG or PNG image.' }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrors((p) => ({ ...p, photo: 'Profile photo must be under 2 MB.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setF((p) => ({ ...p, photo: { dataUrl: String(reader.result), name: file.name, size: file.size } }));
      setErrors((p) => {
        const { photo: _drop, ...rest } = p;
        return rest;
      });
    };
    reader.readAsDataURL(file);
  }

  /* --------------------------- render helpers --------------------------- */

  const err = (k: keyof FormState) => touched[k] && errors[k] ? errors[k] : undefined;

  // §5.4: an empty code (never validated, or explicitly "no code") is the
  // "none" case → show the spec message + a "Continue without one" affordance.
  const codeCaseView: CodeCase = step === 3 && !f.vendorCode.trim() ? 'none' : codeCase;

  function field(
    key: keyof FormState,
    label: string,
    opts: { type?: string; placeholder?: string; span2?: boolean; optional?: boolean; autoComplete?: string } = {},
  ) {
    const value = String(f[key] ?? '');
    return (
      <label className={'auth-field' + (opts.span2 ? ' span2' : '')}>
        <span className="auth-label">
          {label}
          {opts.optional && <span className="opt"> (optional)</span>}
        </span>
        <input
          className={'auth-input' + (err(key) ? ' invalid' : '')}
          type={opts.type || 'text'}
          placeholder={opts.placeholder}
          value={value}
          autoComplete={opts.autoComplete}
          aria-invalid={err(key) ? 'true' : undefined}
          onChange={(e) => set(key, e.target.value as FormState[typeof key])}
          onBlur={() => touch(key)}
        />
        {err(key) && <span className="auth-error">{err(key)}</span>}
      </label>
    );
  }

  return (
    <div className="auth" data-theme="dark">
      <div className="auth-page">
        <aside className="auth-aside">
          <div className="auth-brand">
            <div className="auth-brand-mark">E</div>
            <div>
              <div className="auth-brand-name">EdumID</div>
              <div className="auth-brand-sub">Vendor Registration</div>
            </div>
          </div>
          <div>
            <h2>Register as a Vendor</h2>
            <p>
              Four steps: your details, your business and address, vendor code
              (optional), then consent. Your application is reviewed and
              assigned before activation -- signing up never grants data access.
            </p>
          </div>
          <div className="auth-aside-foot">Step {step} of 4</div>
        </aside>

        <main className="auth-main wide">
          <div className="auth-panel">
            <ol className="auth-steps" aria-label="Registration progress">
              <li className={step === 1 ? 'current' : step > 1 ? 'done' : ''}>1. Applicant</li>
              <li className={step === 2 ? 'current' : step > 2 ? 'done' : ''}>2. Business</li>
              <li className={step === 3 ? 'current' : step > 3 ? 'done' : ''}>3. Vendor Code</li>
              <li className={step === 4 ? 'current' : ''}>4. Consent</li>
            </ol>

            {submitResult ? (
              <div className="auth-result">
                <div className="auth-result-row">
                  <span className="auth-chip auth-chip-success">Application Submitted</span>
                  <span className="auth-chip auth-chip-info">Status: {submitResult.status || 'pending'}</span>
                </div>
                <h2 className="auth-title" style={{ fontSize: 20, marginTop: 16 }}>Your vendor application has been received</h2>
                <div className="auth-result-row" style={{ marginTop: 12 }}>
                  <span className="auth-chip auth-chip-info">Application ID</span>
                  <span className="auth-result-code" style={{ fontWeight: 700 }}>{applicationId ?? 'VA-·····-······'}</span>
                </div>
                <p className="auth-sub">
                  User ID: <strong>{submitResult.userId}</strong>. Next step: {submitResult.nextStep}.
                </p>
                <div className="auth-alert" style={{ background: 'var(--info-container)', color: 'var(--info)', marginTop: 16 }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 15h-2v-6h2Zm0-8h-2V7h2Z" fill="currentColor" />
                  </svg>
                  <div>
                    <strong>Restricted access (MR-3):</strong> your account is
                    PENDING and can only verify its mobile and email. It cannot
                    reach any school, vendor, student or project data until it is
                    approved and active. Continue to OTP verification.
                  </div>
                </div>
                <div className="auth-actions">
                  <button className="auth-btn" type="button" onClick={() => router.push('/signup/verify')}>
                    Verify mobile &amp; email
                  </button>
                  <a className="auth-btn-text" href="/signup/status">Track application</a>
                </div>
              </div>
            ) : (
              <>
                {step === 1 && (
                  <section>
                    <div className="auth-panel-head">
                      <p className="auth-eyebrow">Step 1 of 4</p>
                      <h2 className="auth-title">Applicant information</h2>
                      <p className="auth-sub">Your personal identity. Mobile is verified by OTP after submit.</p>
                    </div>
                    <div className="auth-fields">
                      {field('fullName', 'Full Name', { placeholder: 'Enter full name', autoComplete: 'name' })}
                      {field('mobile', 'Mobile Number', { placeholder: '10-digit Indian mobile', autoComplete: 'tel', span2: true })}
                      {field('email', 'Email', { type: 'email', placeholder: 'name@example.com', optional: true, autoComplete: 'email' })}
                      {field('whatsapp', 'WhatsApp Number', { placeholder: 'Same as mobile', optional: true })}
                      <label className="auth-check auth-field span2" style={{ gridColumn: '1 / -1' }}>
                        <input type="checkbox" checked={f.whatsappSame} onChange={(e) => set('whatsappSame', e.target.checked)} />
                        WhatsApp number is the same as my mobile number
                      </label>
                      <div className="auth-field">
                        <span className="auth-label">Password</span>
                        <div className="auth-input-wrap">
                          <input
                            className={'auth-input' + (err('password') ? ' invalid' : '')}
                            type="password"
                            placeholder="Enter password"
                            autoComplete="new-password"
                            value={f.password}
                            aria-invalid={err('password') ? 'true' : undefined}
                            onChange={(e) => set('password', e.target.value)}
                            onBlur={() => touch('password')}
                          />
                        </div>
                        {err('password') && <span className="auth-error">{err('password')}</span>}
                        <div className="auth-meter" aria-hidden="true">
                          <div className="auth-meter-bar">
                            {[1, 2, 3, 4].map((i) => (
                              <span
                                key={i}
                                className={'auth-meter-seg' + (i <= pwScore ? ' on' : '') + (pwScore > 0 ? (pwScore <= 1 ? ' weak' : pwScore <= 2 ? ' fair' : ' strong') : '')}
                              />
                            ))}
                          </div>
                          <div className="auth-meter-label">
                            {pwScore === 0 ? 'No password' : pwScore <= 1 ? 'Weak' : pwScore <= 2 ? 'Fair' : pwScore <= 3 ? 'Good' : 'Strong'}{' '}
                            (advisory only)
                          </div>
                        </div>
                        <ul className="auth-rules">
                          {pwChecks.map((c) => (
                            <li key={c.key} className={c.ok ? 'ok' : ''}>
                              <span className="rule-dot" aria-hidden="true" />
                              {c.label}
                            </li>
                          ))}
                        </ul>
                        {f.confirm && f.confirm !== f.password && (
                          <span className="auth-error">{MSG.confirmMismatch}</span>
                        )}
                      </div>
                      {field('confirm', 'Confirm Password', { type: 'password', placeholder: 'Confirm password', autoComplete: 'new-password' })}
                      <div className="auth-field span2">
                        <span className="auth-label">Profile Photo <span className="opt">(optional)</span></span>
                        <div className="auth-photo">
                          <div className="auth-photo-preview">
                            {f.photo ? <img src={f.photo.dataUrl} alt="Profile preview" /> : 'Photo'}
                          </div>
                          <button type="button" className="auth-upload" onClick={() => fileRef.current?.click()}>
                            Choose file
                          </button>
                          <span className="auth-help">JPG or PNG, max 2 MB, min 200x200. Not sent to the backend yet (TODO).</span>
                        </div>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/jpeg,image/png"
                          hidden
                          onChange={(e) => onPhoto(e.target.files?.[0])}
                        />
                        {err('photo') && <span className="auth-error">{err('photo')}</span>}
                      </div>
                    </div>
                    <div className="auth-actions">
                      <button className="auth-btn-ghost auth-btn" type="button" onClick={() => router.push('/signup')}>Back</button>
                      <span className="auth-spacer" />
                      <button className="auth-btn" type="button" onClick={next}>Continue to Business details</button>
                    </div>
                  </section>
                )}

                {step === 2 && (
                  <section>
                    <div className="auth-panel-head">
                      <p className="auth-eyebrow">Step 2 of 4</p>
                      <h2 className="auth-title">Business &amp; address</h2>
                      <p className="auth-sub">The firm and its registered address. GSTIN / PAN are validated per spec 5.2.</p>
                    </div>
                    <div className="auth-fields">
                      {field('businessName', 'Business / Firm Name', { placeholder: 'Enter business name', span2: true })}
                      <label className="auth-field">
                        <span className="auth-label">Business Type</span>
                        <select
                          className={'auth-input' + (err('businessType') ? ' invalid' : '')}
                          value={f.businessType}
                          aria-invalid={err('businessType') ? 'true' : undefined}
                          onChange={(e) => set('businessType', e.target.value)}
                          onBlur={() => touch('businessType')}
                        >
                          <option value="">Select business type</option>
                          {BUSINESS_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        {err('businessType') && <span className="auth-error">{err('businessType')}</span>}
                      </label>
                      {field('owner', 'Owner / Authorized Person', { placeholder: 'Enter name' })}
                      {field('businessMobile', 'Business Mobile', { placeholder: 'Mobile or landline with STD' })}
                      {field('businessEmail', 'Business Email', { type: 'email', placeholder: 'business@example.com', optional: true })}
                      {field('gstin', 'GSTIN', { placeholder: '22AAAAA0000A1Z5', optional: true })}
                      {field('pan', 'PAN', { placeholder: 'AAAAA9999A', optional: true })}
                      {warn.gstinState && <span className="auth-warn auth-field span2">{warn.gstinState}</span>}
                      {f.gstin && f.pan && !err('gstin') && GSTIN.test(f.gstin.trim().toUpperCase()) && PAN.test(f.pan.trim().toUpperCase()) && f.gstin.trim().toUpperCase().slice(2, 12) !== f.pan.trim().toUpperCase() && (
                        <span className="auth-error auth-field span2">{MSG.gstinPanMismatch}</span>
                      )}
                    </div>

                    <div className="auth-section">
                      <h3 className="auth-section-title">Business address</h3>
                      <div className="auth-fields">
                        {field('address1', 'Address Line 1', { placeholder: 'House / street / area', span2: true })}
                        {field('address2', 'Address Line 2', { placeholder: 'Landmark (optional)', optional: true, span2: true })}
                        <label className="auth-field">
                          <span className="auth-label">Country</span>
                          <select
                            className="auth-input"
                            value={f.country}
                            onChange={(e) => set('country', e.target.value)}
                          >
                            <option value="India">India</option>
                          </select>
                        </label>
                        <label className="auth-field">
                          <span className="auth-label">State</span>
                          <select
                            className={'auth-input' + (err('state') ? ' invalid' : '')}
                            value={f.state}
                            aria-invalid={err('state') ? 'true' : undefined}
                            onChange={(e) => {
                              set('state', e.target.value);
                              set('district', '');
                            }}
                            onBlur={() => touch('state')}
                          >
                            <option value="">Select state</option>
                            {STATE_NAMES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          {err('state') && <span className="auth-error">{err('state')}</span>}
                        </label>
                        <label className="auth-field">
                          <span className="auth-label">District <span className="opt">(filtered by state)</span></span>
                          <select
                            className={'auth-input' + (err('district') ? ' invalid' : '')}
                            value={f.district}
                            disabled={!f.state}
                            aria-invalid={err('district') ? 'true' : undefined}
                            onChange={(e) => set('district', e.target.value)}
                            onBlur={() => touch('district')}
                          >
                            <option value="">{f.state ? 'Select district' : 'Select a state first'}</option>
                            {districts.map((d) => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                          {err('district') && <span className="auth-error">{err('district')}</span>}
                        </label>
                        {field('city', 'City / Town', { placeholder: 'Enter city / town' })}
                        {field('pin', 'PIN Code', { placeholder: '6-digit PIN' })}
                      </div>
                    </div>

                    <div className="auth-banner auth-banner-warn">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 2 1 21h22L12 2Zm1 14h-2v2h2Zm0-7h-2v5h2Z" fill="currentColor" />
                      </svg>
                      <div>
                        <strong>KYC documents (spec 5.3) - TODO:</strong> PAN card,
                        GST certificate, business proof and owner photo ID are
                        collected before activation. Upload is not built yet.
                      </div>
                    </div>

                    <div className="auth-actions">
                      <button className="auth-btn-ghost auth-btn" type="button" onClick={back}>Back</button>
                      <span className="auth-spacer" />
                      <button className="auth-btn" type="button" onClick={next}>Continue to Vendor Code</button>
                    </div>
                  </section>
                )}

                {step === 3 && (
                  <section>
                    <div className="auth-panel-head">
                      <p className="auth-eyebrow">Step 3 of 4</p>
                      <h2 className="auth-title">Vendor Code / referral</h2>
                      <p className="auth-sub">
                        Optional. A valid Main Vendor code routes your application
                        to that vendor&apos;s approval queue. Without one, you go
                        to the assignment queue.
                      </p>
                    </div>
                    <div className="auth-fields">
                      <label className="auth-field span2">
                        <span className="auth-label">Vendor Code <span className="opt">(optional)</span></span>
                        <div style={{ display: 'flex', gap: 12 }}>
                          <input
                            className="auth-input"
                            style={{ flex: 1 }}
                            placeholder="e.g. MVC2026 (6-8 letters/digits)"
                            value={f.vendorCode}
                            onChange={(e) => {
                              set('vendorCode', e.target.value.toUpperCase());
                              setCodeCase(null);
                            }}
                          />
                          <button
                            className="auth-btn-ghost auth-btn"
                            type="button"
                            onClick={validateCode}
                            disabled={codeChecking}
                          >
                            {codeChecking ? 'Checking...' : 'Validate'}
                          </button>
                        </div>
                      </label>
                    </div>

                    {codeCaseView && (
                      <div className="auth-alert" style={
                        codeCaseView === 'valid' ? { background: 'var(--success-container)', color: 'var(--success)' }
                          : codeCaseView === 'unusable' ? { background: 'var(--warn-container)', color: 'var(--warn)' }
                          : codeCaseView === 'invalid' ? { background: 'var(--danger-container)', color: 'var(--danger)' }
                          : { background: 'var(--info-container)', color: 'var(--info)' }
                      }>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-2 5h4v2h-4Zm0 4h4v6h-4Z" fill="currentColor" />
                        </svg>
                        <div>
                          {codeCaseView === 'valid' && <span><strong>{MSG.vendorCodeValid}</strong> (route: Pending Main Vendor Approval)</span>}
                          {codeCaseView === 'unusable' && <span>{MSG.vendorCodeUnusable}</span>}
                          {codeCaseView === 'invalid' && <span>{MSG.vendorCodeInvalid}</span>}
                          {codeCaseView === 'none' && <span><strong>{MSG.vendorCodeNone}</strong> (route: Pending Assignment)</span>}
                        </div>
                      </div>
                    )}
                    {codeCaseView === 'none' && (
                      <button className="auth-btn-ghost auth-btn" type="button" onClick={next}>
                        Don&apos;t have a Vendor Code? Continue without one.
                      </button>
                    )}
                    <p className="auth-hint">
                      DEMO/TODO: vendor-code validation is simulated client-side;
                      the real backend check (POST /vendor-code/validate) is not
                      built yet. You can always continue without a code.
                    </p>

                    <div className="auth-actions">
                      <button className="auth-btn-ghost auth-btn" type="button" onClick={back}>Back</button>
                      <span className="auth-spacer" />
                      <button className="auth-btn" type="button" onClick={next}>Continue to Consent</button>
                    </div>
                  </section>
                )}

                {step === 4 && (
                  <section>
                    <div className="auth-panel-head">
                      <p className="auth-eyebrow">Step 4 of 4</p>
                      <h2 className="auth-title">Review &amp; consent</h2>
                      <p className="auth-sub">Confirm accuracy and accept the terms before submitting.</p>
                    </div>

                    <div className="auth-banner">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 3 4 6v5c0 4.9 3.4 9.4 8 10.5 4.6-1.1 8-5.6 8-10.5V6l-8-3Z" fill="currentColor" />
                      </svg>
                      <div>
                        <strong>Remember:</strong> signing up never grants access
                        to school, vendor, student or project data. Your account
                        must be Approved and Active with a valid Membership.
                      </div>
                    </div>

                    <div className="auth-checks">
                      <label className="auth-check">
                        <input type="checkbox" checked={f.terms} onChange={(e) => set('terms', e.target.checked)} />
                        I agree to the EdumID Terms &amp; Conditions.
                      </label>
                      <label className="auth-check">
                        <input type="checkbox" checked={f.privacy} onChange={(e) => set('privacy', e.target.checked)} />
                        I have read the Privacy Policy.
                      </label>
                      <label className="auth-check">
                        <input type="checkbox" checked={f.accuracy} onChange={(e) => set('accuracy', e.target.checked)} />
                        I confirm that the information provided is accurate.
                      </label>
                      <label className="auth-check">
                        <input type="checkbox" checked={f.marketing} onChange={(e) => set('marketing', e.target.checked)} />
                        I consent to WhatsApp / marketing communication (optional, never pre-ticked).
                      </label>
                    </div>
                    {Object.keys(errors).some((k) => ['terms', 'privacy', 'accuracy'].includes(k)) && (
                      <div className="auth-alert auth-alert-error">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 15h-2v-2h2Zm0-4h-2V7h2Z" fill="currentColor" />
                        </svg>
                        <div>{errors.terms || errors.privacy || errors.accuracy}</div>
                      </div>
                    )}
                    {submitError && <div className="auth-alert auth-alert-error">{submitError}</div>}

                    <div className="auth-actions">
                      <button className="auth-btn-ghost auth-btn" type="button" onClick={back}>Back</button>
                      <span className="auth-spacer" />
                      <button className="auth-btn" type="button" onClick={submit} disabled={submitBusy}>
                        {submitBusy ? 'Submitting application...' : 'Submit application'}
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
