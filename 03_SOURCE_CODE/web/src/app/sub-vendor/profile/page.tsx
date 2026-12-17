'use client';

import { useEffect, useState } from 'react';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import { SvPageHead, SvKv, SvChip, SvLocked, SvFlagged, SvBanner } from '@/components/sub-vendor/SvShared';

/**
 * My profile — port of sub_vendor_console.html SV_screenProfile, wired to the
 * REAL GET /vendor/profile. Only identity + vendor-org fields exist in the
 * schema (the backend says so in meta.reason), so business address, documents
 * and profile-update requests are honest empty/blocked states — never invented.
 */
export default function SVProfilePage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    subVendorApi
      .profile(token)
      .then((r) => {
        setData((r.data as Record<string, unknown>) ?? null);
        const meta = (r as { meta?: { reason?: string } }).meta;
        setReason(meta?.reason ?? null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load profile'))
      .finally(() => setLoading(false));
  }, []);

  const u = (data?.user ?? {}) as Record<string, unknown>;
  const v = (data?.vendor ?? {}) as Record<string, unknown>;

  return (
    <div>
      <SvPageHead
        title="My profile"
        sub="My business / contact details, documents and vendor code. Changes go to my Main Vendor (and Super Admin where policy requires) as a Profile update request (§10.2)."
        action={
          <button
            type="button"
            className="btn btn-primary"
            disabled
            title="No profile-update-request endpoint exists for vendor scope yet — flagged for the backend."
          >
            <Icon name="edit" size={16} /> Request update
          </button>
        }
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      {loading ? (
        <div className="card" style={{ marginTop: 20 }}><div className="empty"><Icon name="building" size={40} /><div className="empty-title">Loading…</div></div></div>
      ) : !data ? (
        <SvFlagged
          icon="building"
          title="Profile not available"
          note={reason ? `Backend: ${reason}` : 'GET /vendor/profile returned no data for this account.'}
        />
      ) : (
        <div className="sv-stack" style={{ marginTop: 20 }}>
          <div className="grid-12">
            <div className="card span-7">
              <div className="card-head">
                <div className="card-title">Business &amp; contact details</div>
                <SvChip tone={String(v.status ?? '') === 'active' ? 'success' : 'warn'}>{String(v.status ?? '—')}</SvChip>
              </div>
              <SvKv
                rows={[
                  ['Vendor code', <span className="num" key="vc">{String(v.code ?? '—')} <span className="cell-sub">(read-only, issued by my Main Vendor)</span></span>],
                  ['Business name', String(v.name ?? '—')],
                  ['Vendor kind', <SvChip key="vk" tone="primary">{String(v.kind ?? '—')}</SvChip>],
                  ['Signed-in user', `${String(u.full_name ?? '—')} · ${String(u.email ?? '—')}`],
                  ['Primary mobile', <span className="num" key="ph">{String(u.phone ?? '—')}</span>],
                  ['Account status', <SvChip key="us" tone={String(u.status ?? '') === 'active' ? 'success' : 'warn'}>{String(u.status ?? '—')}</SvChip>],
                  ['Parent Main Vendor', '— (not returned by GET /vendor/profile)'],
                ]}
              />
            </div>
            <div className="card span-5">
              <div className="card-head"><div className="card-title">Documents</div><span className="card-action chip">Flagged</span></div>
              <div className="empty">
                <Icon name="fileText" size={36} />
                <div className="empty-title">No document records for vendor scope</div>
                <div>Vendor KYC documents are not exposed by a vendor-scoped endpoint — this panel stays empty rather than showing sample rows.</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="card-title">Profile update requests</div><span className="card-action chip">Track / withdraw</span></div>
            <div className="empty">
              <Icon name="edit" size={36} />
              <div className="empty-title">No profile-update requests</div>
              <div>There is no vendor-scoped endpoint to raise or track a profile update request yet — nothing is invented here.</div>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              A Sub Vendor cannot change its own business identity — requests are reviewed by the Main Vendor (and Super Admin where policy requires).
            </div>
          </div>

          <SvLocked title="Change business identity (name / code / kind)" reason="Issued by the Main Vendor and reviewed as a Profile update request — not editable in this console." who="Main Vendor / Super Admin" />
          <SvLocked title="Upload / replace KYC documents" reason="No vendor-scoped document endpoint exists; documents are managed by the Main Vendor's KYC review." who="Main Vendor" />

          {reason && (
            <SvBanner tone="info" title="What the backend really stores" body={reason} />
          )}
        </div>
      )}
    </div>
  );
}
