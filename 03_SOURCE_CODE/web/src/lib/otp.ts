/**
 * Shared OTP behaviour (spec §6.1 / §6.3), used by every OTP screen:
 * login/otp, forgot-password, signup/verify and signup/status.
 *
 *  - COOLDOWN_LADDER: resend cooldown grows 30s → 60s → 120s → 300s and then
 *    stays at 300s (§6.3).
 *  - OTP_EXPIRY_SECONDS: every code is valid for 5 minutes (§6.1).
 *  - OTP_MSG: the exact applicant-visible messages the spec mandates.
 */

'use client';

import { useEffect, useRef, useState } from 'react';

/** §6.3 resend cooldown ladder. */
export const COOLDOWN_LADDER = [30, 60, 120, 300] as const;

/** §6.1 a code is valid for 5 minutes. */
export const OTP_EXPIRY_SECONDS = 5 * 60;

/** Next cooldown in the ladder (clamped at the 300s ceiling). */
export function nextCooldown(current: number): number {
  const idx = COOLDOWN_LADDER.indexOf(current as (typeof COOLDOWN_LADDER)[number]);
  if (idx === -1) return COOLDOWN_LADDER[0];
  return COOLDOWN_LADDER[Math.min(idx + 1, COOLDOWN_LADDER.length - 1)];
}

/** Spec §6 OTP messages. */
export const OTP_MSG = {
  /** "Incorrect code. N attempts left." */
  incorrect: (attemptsLeft: number) => `Incorrect code. ${attemptsLeft} attempts left.`,
  /** "This code has expired. Request a new one." */
  expired: 'This code has expired. Request a new one.',
  /** "Too many attempts. Request a new code." */
  tooMany: 'Too many attempts. Request a new code.',
} as const;

/** mm:ss countdown formatter. */
export function fmtCountdown(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * One OTP timer state for a screen: the resend cooldown (advanced through the
 * ladder on each resend) and the 5-minute code-expiry countdown.
 */
export function useOtpTimer() {
  const [cooldown, setCooldown] = useState<number>(COOLDOWN_LADDER[0]);
  const [expiryLeft, setExpiryLeft] = useState<number>(OTP_EXPIRY_SECONDS);
  const resends = useRef(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (expiryLeft <= 0) return;
    const t = setInterval(() => setExpiryLeft((e) => Math.max(0, e - 1)), 1000);
    return () => clearInterval(t);
  }, [expiryLeft]);

  /** Reset to the first rung and restart the expiry window (a new code was sent). */
  const start = () => {
    resends.current = 0;
    setCooldown(COOLDOWN_LADDER[0]);
    setExpiryLeft(OTP_EXPIRY_SECONDS);
  };

  /** Resend: advance the ladder and restart the expiry window. */
  const resend = () => {
    resends.current = Math.min(resends.current + 1, COOLDOWN_LADDER.length - 1);
    setCooldown(COOLDOWN_LADDER[resends.current]);
    setExpiryLeft(OTP_EXPIRY_SECONDS);
  };

  return { cooldown, expiryLeft, start, resend };
}
