'use client';

import type { ReactNode } from 'react';
import './auth.css';

/**
 * Shared shell for every authentication screen (login, OTP, MFA, recovery,
 * account status, context selection).
 *
 * Material 3 tokens come from the approved Web_Console prototypes and are
 * applied to `.auth-root`; `data-theme="dark"` mirrors the prototypes'
 * dark palette. No role is ever selected on these screens — the server
 * resolves role/context (spec §4.2, §13; ChatGPT flow principle).
 */
export default function AuthShell({
  children,
  title,
  subtitle,
  theme = 'dark',
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
  theme?: 'dark' | 'light';
}) {
  return (
    <div className="auth-root" data-theme={theme}>
      <div className="auth-shell">
        <div className="w-full max-w-[440px]">
          <div className="mb-6 text-center">
            <p className="auth-brand">EdumID</p>
            <p className="auth-subtitle mt-1">School Identity &amp; Card Management Platform</p>
          </div>
          <div className="auth-card">
            <h1 className="auth-title">{title}</h1>
            {subtitle ? <p className="auth-subtitle mt-2">{subtitle}</p> : null}
            <div className="mt-6">{children}</div>
          </div>
          <p className="auth-hint mt-6 text-center">
            EdumID never asks you to choose a role. Your role and workspace are
            resolved by the server from your verified credentials.
          </p>
        </div>
      </div>
    </div>
  );
}
