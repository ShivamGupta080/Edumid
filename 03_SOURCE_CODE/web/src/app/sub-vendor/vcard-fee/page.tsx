'use client';

import { SvPageHead, SvBanner, SvLocked, SvTableHead, SvChip } from '@/components/sub-vendor/SvShared';
import Icon from '@/components/Icon';

/**
 * V-card Fee / Payment — port of sub_vendor_console.html SV_screenVcardFee,
 * kept INFORMATIONAL on purpose.
 *
 * There is no vendor-scoped endpoint: the fee/payment block is a SCHOOL setting
 * (backend school-vcard.service.ts is @RequireScope('client') and stores it in
 * `vcard_extras`). A vendor token gets 403 SCOPE there, so this console cannot
 * read the current values, cannot preview them and cannot save them.
 *
 * Therefore: no toggle, no fake amount, no fake QR, no dead Save button — only
 * the real role boundary and the list of what the school configures.
 */

const SCHOOL_FIELDS: { field: string; what: string }[] = [
  { field: 'UPI ID', what: 'The school’s UPI handle; the V-card generates the fee QR from it.' },
  { field: 'Fee QR image', what: 'Optional uploaded QR, used when no UPI ID is set.' },
  { field: 'Fee amount', what: 'Amount shown on the public V-card fee block.' },
  { field: 'Payment link', what: 'Target of the “Pay Online” button.' },
  { field: 'Hero video', what: 'Optional mp4 shown at the top of the public V-card page.' },
  { field: 'YouTube channel', what: 'Optional channel link shown on the public V-card page.' },
];

export default function SVVcardFeePage() {
  return (
    <div>
      <SvPageHead
        title="V-card Fee / Payment"
        sub="School apne public V-card par fee/payment block khud set karta hai (settings store → vcard_extras). Ye console us setting ko na padh sakta hai na likh sakta hai."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="School khud set karta hai"
          body="The V-card fee/payment block is a school (client) setting, not a vendor setting: school-vcard.service.ts is @RequireScope('client') and persists to `vcard_extras`. A vendor token is rejected with 403 SCOPE on that route, so no value can be displayed here."
        />

        <SvLocked
          title="Read or change the V-card fee / payment block"
          reason="No vendor-scoped endpoint exists. The block is configured by the school (Principal) under its own client scope; a Sub Vendor may neither read the stored values nor write them."
          who="School Principal (client scope)"
        />

        <SvTableHead title="What the school configures" chip="6 settings" />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Setting</th>
                <th>What it does on the public V-card</th>
                <th>Value</th>
                <th>Editable here</th>
              </tr>
            </thead>
            <tbody>
              {SCHOOL_FIELDS.map((f) => (
                <tr key={f.field}>
                  <td className="cell-main">{f.field}</td>
                  <td className="cell-sub">{f.what}</td>
                  <td className="num">—</td>
                  <td>
                    <SvChip tone="warn">School only</SvChip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="hint">
          Every “Value” is “—” because the stored value lives behind a client-scoped route this role cannot call.
          Nothing is pre-filled and no preview is rendered — a fake amount or QR would mislead the school.
        </div>

        <div className="card">
          <div className="empty">
            <Icon name="qrCode" size={40} />
            <div className="empty-title">No preview available</div>
            <div>
              The public V-card fee block is rendered from the school’s own `vcard_extras` row. Without a vendor-scoped
              read there is no data to preview, so the prototype’s preview card is intentionally not reproduced.
            </div>
          </div>
        </div>

        <SvBanner
          tone="warn"
          title="Where to change it"
          body="The school (Principal / school admin) sets the UPI ID, fee amount, payment link, hero video and YouTube channel in its own V-card settings. Ask the school to update it there — this console cannot proxy that write."
        />
      </div>
    </div>
  );
}
