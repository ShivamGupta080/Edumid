/**
 * EdumID Login & Signup Spec v2 — signup-side constants.
 *
 * Every regex, message and rule here is transcribed from spec v2:
 *  - §5.1/5.2  vendor field validation (GSTIN / PAN patterns, cross-check)
 *  - §5.4      vendor code cases + exact applicant-visible messages
 *  - §5.5      consent requirements
 *  - §6        OTP behaviour and messages
 *  - §7.1      Application ID format
 *  - §10.1     password rules
 * Shared by the vendor wizard, the OTP screen and application tracking so the
 * wording can never drift between screens.
 */

/* --------------------------------- patterns ------------------------------- */

/** Indian mobile: 10 digits starting 6–9 (spec §2.2 [Proposed]). */
export const IN_MOBILE = /^[6-9]\d{9}$/;

/** RFC-ish email. */
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** GSTIN, spec §5.2: 15 chars. */
export const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** PAN, spec §5.2. */
export const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/**
 * Vendor Code, spec §5.4 [Proposed]: 6–8 uppercase alphanumeric, excluding
 * look-alikes (0/O, 1/I), case-insensitive on entry.
 */
export const VENDOR_CODE = /^[A-HJ-NP-Z2-9]{6,8}$/;

/**
 * Application ID, spec §7.1 [Proposed]: VA-YYMM-XXXXXX, where XXXXXX is 6
 * random Crockford Base32 chars. Alphabet matches the backend exactly
 * (backend/src/modules/auth/spec.constants.ts:70 BASE32 =
 * '0123456789ABCDEFGHJKMNPQRSTVWXYZ'), i.e. digits 0-9 kept, and the
 * look-alikes I, L, O, U excluded. As a regex class that is [0-9A-HJKMNP-TV-Z].
 */
export const APPLICATION_ID = /^VA-\d{4}-[0-9A-HJKMNP-TV-Z]{6}$/;

/** Full name, spec §5.1: letters, spaces, . ' - ; no digits. */
export const FULL_NAME = /^[A-Za-z .'\-]+$/;

/* ------------------------------ password rules ---------------------------- */

/**
 * §10.1 — minimum 10 chars, max 128, no forced symbol rules, advisory meter
 * only (the server enforces). `blockedPatterns` implements the blocklist rule:
 * common passwords, the user's mobile / name / "edumid".
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export interface PasswordContext {
  mobile?: string;
  name?: string;
}

export interface PasswordCheck {
  key: string;
  label: string;
  ok: boolean;
}

export function passwordChecks(value: string, ctx: PasswordContext = {}): PasswordCheck[] {
  const v = value ?? '';
  const digitsOnly = v.replace(/\D/g, '');
  const mobileDigits = (ctx.mobile ?? '').replace(/\D/g, '');
  const hitsBlocklist = v.toLowerCase().includes('edumid');
  const weak =
    /^(password|passw0rd|12345678|123456789|1234567890|qwerty|qwertyuiop|letmein|welcome|iloveyou|admin@123|abcd1234|000000000|1111111111)/i.test(
      v,
    );
  const containsMobile = mobileDigits.length >= 10 && digitsOnly.includes(mobileDigits);
  const nameToken = (ctx.name ?? '').trim().toLowerCase();
  const containsName = nameToken.length >= 4 && v.toLowerCase().includes(nameToken);

  return [
    { key: 'len', label: `At least ${PASSWORD_MIN} characters`, ok: v.length >= PASSWORD_MIN },
    { key: 'max', label: `At most ${PASSWORD_MAX} characters`, ok: v.length <= PASSWORD_MAX },
    {
      key: 'weak',
      label: 'Not a common / blocked password (e.g. “edumid”, the user’s mobile or name)',
      ok: v.length > 0 && !weak && !hitsBlocklist && !containsMobile && !containsName,
    },
  ];
}

/** 0–4 advisory strength score for the meter. */
export function passwordScore(value: string, checks: PasswordCheck[]): number {
  if (!value) return 0;
  const passed = checks.filter((c) => c.ok).length;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  return Math.min(4, Math.floor((passed / checks.length) * 2.5) + Math.floor(variety / 2));
}

/* ------------------------------- messages -------------------------------- */

export const MSG = {
  nameRequired: 'Full Name is required.',
  nameInvalid: 'Enter a valid full name (letters, spaces, . ’ - only).',
  mobileRequired: 'Mobile Number is required.',
  mobileInvalid: 'Enter a valid 10-digit Indian mobile number (starting 6–9).',
  emailInvalid: 'Enter a valid email address.',
  confirmRequired: 'Confirm Password is required.',
  confirmMismatch: 'Passwords do not match.',
  passwordEmpty: 'Please enter a password.',
  passwordWeak: 'Choose a stronger password.',
  passwordBlocked: 'This password is not allowed.',
  businessNameRequired: 'Business / Firm Name is required.',
  businessNameLength: 'Business name must be 2–120 characters.',
  ownerRequired: 'Owner / Authorized Person is required.',
  businessMobileInvalid: 'Enter a valid business mobile number.',
  businessEmailInvalid: 'Enter a valid business email address.',
  gstinInvalid: 'Enter a valid 15-character GSTIN.',
  panInvalid: 'Enter a valid PAN (AAAAA9999A).',
  gstinPanMismatch: 'GSTIN characters 3–12 must match the PAN.',
  addressRequired: 'Address Line 1 is required.',
  stateRequired: 'Select a State.',
  districtRequired: 'Select a District.',
  cityRequired: 'City / Town is required.',
  pinRequired: 'PIN Code is required.',
  pinInvalid: 'Enter a valid 6-digit PIN Code (first digit not 0).',
  vendorCodeInvalid: 'Invalid Vendor Code. Check it or continue without one.',
  vendorCodeUnusable: 'This code cannot be used. You can continue without a code.',
  vendorCodeValid:
    'Vendor Code verified. Your application will be routed to the linked vendor for review.',
  vendorCodeNone: 'Your application will be assigned for review.',
  termsRequired: 'Please accept the Terms & Conditions.',
  privacyRequired: 'Please accept the Privacy Policy.',
  accuracyRequired: 'Please confirm the information provided is accurate.',
} as const;

/* ------------------------------ business types ---------------------------- */

/** §5.2 Business Type options. */
export const BUSINESS_TYPES = [
  'Individual',
  'Sole Proprietorship',
  'Partnership',
  'LLP',
  'Private Limited',
  'Public Limited',
  'Other (specify)',
] as const;

/* --------------------------- state → district data ------------------------ */

/**
 * Client-side State → District filter for the address block (§5.2 "District —
 * filtered by State"). This is UI convenience only; the authoritative list is
 * resolved server-side. Districts shown are representative, not exhaustive.
 */
export const STATES: Record<string, string[]> = {
  'Andhra Pradesh': ['Anantapur', 'Chittoor', 'East Godavari', 'Guntur', 'Krishna', 'Visakhapatnam'],
  'Arunachal Pradesh': ['Changlang', 'East Siang', 'Itanagar', 'Tawang'],
  Assam: ['Guwahati', 'Dibrugarh', 'Jorhat', 'Silchar', 'Tezpur'],
  Bihar: ['Bhagalpur', 'Gaya', 'Muzaffarpur', 'Patna', 'Saran'],
  Chhattisgarh: ['Bilaspur', 'Durg', 'Raipur', 'Korba'],
  Delhi: ['Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'South Delhi', 'West Delhi'],
  Goa: ['North Goa', 'South Goa'],
  Gujarat: ['Ahmedabad', 'Rajkot', 'Surat', 'Vadodara', 'Gandhinagar'],
  Haryana: ['Faridabad', 'Gurugram', 'Hisar', 'Karnal', 'Panipat'],
  'Himachal Pradesh': ['Kangra', 'Mandi', 'Shimla', 'Solan'],
  Jharkhand: ['Dhanbad', 'Jamshedpur', 'Ranchi'],
  Karnataka: ['Bengaluru', 'Hubballi', 'Kalaburagi', 'Mangaluru', 'Mysuru'],
  Kerala: ['Ernakulam', 'Kozhikode', 'Thiruvananthapuram', 'Thrissur'],
  'Madhya Pradesh': ['Bhopal', 'Gwalior', 'Indore', 'Jabalpur', 'Ujjain'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
  Manipur: ['Imphal East', 'Imphal West', 'Thoubal'],
  Meghalaya: ['East Khasi Hills', 'West Garo Hills'],
  Mizoram: ['Aizawl', 'Lunglei'],
  Nagaland: ['Dimapur', 'Kohima'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Sambalpur'],
  Punjab: ['Amritsar', 'Jalandhar', 'Ludhiana', 'Mohali', 'Patiala'],
  Rajasthan: ['Jaipur', 'Jodhpur', 'Kota', 'Udaipur'],
  Sikkim: ['East Sikkim', 'South Sikkim', 'West Sikkim'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem', 'Tiruchirappalli'],
  Telangana: ['Hyderabad', 'Rangareddy', 'Warangal', 'Nizamabad'],
  Tripura: ['Agartala', 'Udaipur'],
  'Uttar Pradesh': ['Agra', 'Ghaziabad', 'Kanpur', 'Lucknow', 'Varanasi'],
  Uttarakhand: ['Dehradun', 'Haridwar', 'Nainital'],
  'West Bengal': ['Kolkata', 'Howrah', 'Darjeeling', 'Siliguri'],
  'Jammu & Kashmir': ['Jammu', 'Srinagar', 'Baramulla'],
  Ladakh: ['Kargil', 'Leh'],
  'Andaman & Nicobar Islands': ['Port Blair'],
  Chandigarh: ['Chandigarh'],
  'Dadra & Nagar Haveli and Daman & Diu': ['Daman', 'Silvassa'],
  Lakshadweep: ['Kavaratti'],
  Puducherry: ['Puducherry', 'Karaikal'],
};

export const STATE_NAMES = Object.keys(STATES);

/**
 * §5.2 GSTIN state codes (the 2-digit prefix of a 15-char GSTIN) mapped to the
 * state name used by the address block. Used only for a NON-BLOCKING warning
 * when the GSTIN prefix does not match the selected State; it never blocks.
 * Ladakh has no distinct GSTIN code yet (it inherits the J&K code 01), so it
 * is intentionally absent — no warning is raised for it.
 */
export const GSTIN_STATE_CODES: Record<string, string> = {
  'Jammu & Kashmir': '01',
  'Himachal Pradesh': '02',
  Punjab: '03',
  Chandigarh: '04',
  Uttarakhand: '05',
  Haryana: '06',
  Delhi: '07',
  Rajasthan: '08',
  'Uttar Pradesh': '09',
  Bihar: '10',
  Sikkim: '11',
  'Arunachal Pradesh': '12',
  Nagaland: '13',
  Manipur: '14',
  Mizoram: '15',
  Tripura: '16',
  Meghalaya: '17',
  Assam: '18',
  'West Bengal': '19',
  Jharkhand: '20',
  Odisha: '21',
  Chhattisgarh: '22',
  'Madhya Pradesh': '23',
  Gujarat: '24',
  'Dadra & Nagar Haveli and Daman & Diu': '26',
  Maharashtra: '27',
  Karnataka: '29',
  Goa: '30',
  Lakshadweep: '31',
  Kerala: '32',
  'Tamil Nadu': '33',
  Puducherry: '34',
  'Andaman & Nicobar Islands': '35',
  Telangana: '36',
  'Andhra Pradesh': '37',
};

/**
 * Normalize a typed mobile to the 10-digit Indian form (spec §2.2).
 * Only strips a country code / trunk prefix when the digit count proves one is
 * there — a bare 10-digit number must never be truncated (e.g. 9123456789 is a
 * valid number, not "+91 23456789").
 */
export function normalizeIndianMobile(raw: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

/** Mask a verified mobile the way the OTP screen shows it (§6.2). */
export function maskMobile(m: string): string {
  const d = normalizeIndianMobile(m);
  return d.length === 10 ? `+91 ${d.slice(0, 2)}XXXXXX${d.slice(8)}` : m;
}
