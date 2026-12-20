'use client';

import Link from 'next/link';
import './signup.css';

/**
 * EdumID CREATE ACCOUNT entry (ChatGPT flow, section 2): the two registration
 * routes.
 *
 * - Register as Vendor  -> /signup/vendor  (spec v2 section 5, multi-step wizard)
 * - Register as School / User -> deferred (controlled onboarding; no public
 *   self-registration for Teacher / Staff / Field Executive / Production,
 *   per ChatGPT section 18).
 *
 * Core rule (spec v2 section 1 + ChatGPT section 2): signup NEVER grants data
 * access. Only an Approved + Active account with a valid Membership can.
 */
export default function SignUpEntryPage() {
  return (
    <div className="auth" data-theme="dark">
      <div className="auth-page">
        <aside className="auth-aside">
          <div className="auth-brand">
            <div className="auth-brand-mark">E</div>
            <div>
              <div className="auth-brand-name">EdumID</div>
              <div className="auth-brand-sub">School Identity &amp; Card Management Platform</div>
            </div>
          </div>
          <div>
            <h2>Create your EdumID account</h2>
            <p>
              One unified identity, many provisioning routes. Signup, approval,
              activation and login are deliberately separate -- registration
              never opens school, vendor or student data.
            </p>
          </div>
          <div className="auth-aside-foot">
            Terms &amp; Conditions . Privacy Policy . Help &amp; Support
          </div>
        </aside>

        <main className="auth-main">
          <div className="auth-panel">
            <div className="auth-panel-head">
              <p className="auth-eyebrow">Create Account</p>
              <h1 className="auth-title">Choose the type of account registration</h1>
              <p className="auth-sub">
                Select how you want to register. Operational roles (Teacher,
                School Staff, Field Executive, Production Manager, Machine
                Operator, Accountant) are created through authorized workflows,
                never public self-registration.
              </p>
            </div>

            <div className="auth-banner">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 3 4 6v5c0 4.9 3.4 9.4 8 10.5 4.6-1.1 8-5.6 8-10.5V6l-8-3Zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm0 5c-2 0-3.6 1-3.6 2.4 0 .9 2 1.6 3.6 1.6s3.6-.7 3.6-1.6C15.6 13 14 12 12 12Z"
                  fill="currentColor"
                />
              </svg>
              <div>
                <strong>Core rule:</strong> signing up never grants access to
                school, vendor, student or project data. Your account must be{' '}
                <strong>Approved</strong> and <strong>Active</strong> with a
                valid Membership before you can sign in.
              </div>
            </div>

            <div className="auth-cards">
              <Link href="/signup/vendor" className="auth-card">
                <div className="auth-card-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4 5h16a1 1 0 0 1 1 1v2H3V6a1 1 0 0 1 1-1Zm-1 5h18v10a1 1 0 0 1-1 1h-6v-6h-4v6H4a1 1 0 0 1-1-1V10Zm3 3h4v2H6v-2Zm8 0h4v2h-4v-2Z"
                      fill="currentColor"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="auth-card-title">Register as Vendor</h3>
                  <p className="auth-card-desc">
                    Apply for a Main / Sub Vendor account to manage authorized
                    school projects, production and related operations.
                    Multi-step application with approval, then activation.
                  </p>
                </div>
                <span className="auth-card-chev" aria-hidden="true">&rsaquo;</span>
              </Link>

              <div
                className="auth-card"
                aria-disabled="true"
                role="link"
                aria-label="Register as School / User — coming soon"
              >
                <div className="auth-card-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 3 1 9l11 6 9-4.9V17h2V9L12 3ZM5 13.2V17c0 1.7 3.1 3 7 3s7-1.3 7-3v-3.8l-7 3.8-7-3.8Z"
                      fill="currentColor"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="auth-card-title">Register as School / User</h3>
                  <p className="auth-card-desc">
                    Activate an account created or invited through authorized
                    school or vendor workflows (Principal, Teacher, Staff,
                    Student, Parent). Requires an invitation / activation code.
                  </p>
                  <p className="auth-card-desc auth-card-badge" style={{ fontWeight: 600 }}>
                    Coming soon — school &amp; user accounts are created through controlled onboarding.
                  </p>
                </div>
                <span className="auth-card-chev" aria-hidden="true">&rsaquo;</span>
              </div>
            </div>

            <p className="auth-foot">
              Already have an application?{' '}
              <Link href="/signup/status">Track your application</Link>
              {' | '}
              <Link href="/login">Back to login</Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
