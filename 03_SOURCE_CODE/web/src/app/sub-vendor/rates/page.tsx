'use client';

import { useEffect, useMemo, useState } from 'react';
import { svFinanceApi, type SvRate } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  inr,
  reasonOf,
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Reprint rates — port of sub_vendor_console.html SV_screenRates, wired to the
 * REAL GET /reprint/rates (reprint.controller.ts → ReprintService.listRates).
 *
 * A Sub Vendor does NOT own reprint rates (C57): the service resolves the
 * applicable vendor to `vendors.parent_vendor_id` when the caller is a
 * sub_vendor, so the rows returned are the platform rate + the Main Vendor's
 * inherited rate. Read-only by design — the prototype's disabled Edit button is
 * replaced by a named locked capability instead of a dead control.
 */

const SCOPE_LABEL: Record<string, string> = {
  platform: 'Platform rate (Super Admin)',
  vendor: 'Main Vendor rate — inherited (C57)',
};

export default function SVRatesPage() {
  const [rates, setRates] = useState<SvRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr('Not signed in.');
      setLoading(false);
      return;
    }
    svFinanceApi
      .reprintRates(token)
      .then((r) => setRates(r.data ?? []))
      .catch((e) => setErr(reasonOf(e).message))
      .finally(() => setLoading(false));
  }, []);

  const sorted = useMemo(
    () => [...rates].sort((a, b) => (a.scope === 'platform' ? -1 : b.scope === 'platform' ? 1 : 0)),
    [rates],
  );

  return (
    <div>
      <SvPageHead
        title="Reprint rates"
        sub="I quote reprints at my parent Main Vendor’s rates (C57). These are inherited and read-only for a Sub Vendor."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="Rates inherited from my parent Main Vendor (C57)"
          body="A Sub Vendor cannot set its own reprint rates — GET /reprint/rates returns the platform rate plus my Main Vendor’s rate, read-only. The school must be told the charge and reason before a billable reprint is confirmed."
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>GET /reprint/rates failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        <div className="card">
          <div className="card-head">
            <div className="card-title">Reprint rates · read-only</div>
            <span className="card-action chip primary">
              <Icon name="lock" size={13} /> Inherited · locked
            </span>
          </div>

          {loading ? (
            <div className="empty">
              <Icon name="percent" size={40} />
              <div className="empty-title">Loading…</div>
            </div>
          ) : sorted.length === 0 ? (
            <div className="empty">
              <Icon name="percent" size={40} />
              <div className="empty-title">No reprint rate on record</div>
              <div>
                GET /reprint/rates returned an empty list for my scope (platform + my Main Vendor’s rates).
                Rates are set by the Super Admin / Main Vendor — nothing is inherited yet, so no price is shown.
              </div>
            </div>
          ) : (
            sorted.map((r) => (
              <div className="sv-rate" key={r.id}>
                <div>
                  <div className="r-name">{SCOPE_LABEL[r.scope] ?? r.scope}</div>
                  <div className="r-sub num">
                    set by {r.set_by ?? '—'} · created {svDate(r.created_at)} · rate id {r.id.slice(0, 8)}
                  </div>
                </div>
                <div className="r-sub">
                  Inherited rate (read-only)
                  <br />
                  <strong className="num" style={{ fontSize: 15, color: 'var(--on-surface)' }}>
                    {inr(r.unit_price)}
                  </strong>
                  <br />
                  <span className="num">cap {inr(r.max_price)}</span>
                </div>
                <div className="filter-row">
                  <SvChip tone="primary">
                    <Icon name="lock" size={13} /> Locked
                  </SvChip>
                </div>
              </div>
            ))
          )}

          <div style={{ marginTop: 16 }}>
            <SvBanner
              tone="info"
              title="Cost liability unchanged (C57)"
              body="Verified production defects and operational mistakes are never charged to the school (C57)."
            />
          </div>
        </div>

        <SvLocked
          title="Edit a reprint rate"
          reason="POST /reprint/rates exists, but a Sub Vendor may not set rates — the backend resolves my applicable rate to my Main Vendor’s (C57). Rate setting belongs to the Main Vendor (within the platform cap) or Super Admin."
          who="Main Vendor / Super Admin"
        />

        <div className="hint">
          Source: GET /reprint/rates — real rows only. Fields are `unit_price`, `max_price`, `scope`, `set_by`;
          a rate has no product name in the API, so the scope + rate id is shown instead of an invented name.
        </div>
      </div>
    </div>
  );
}
