'use client';

import { useEffect, useState } from 'react';
import { svFinanceApi, type SvNotification, type SvNotificationPref } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  reasonOf,
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Settings — port of sub_vendor_console.html SV_screenSettings.
 *
 * REAL reads: GET /notifications/preferences (own channel prefs, C55) and
 * GET /notifications (own in-app list, C55).
 * REAL 403: GET /audit needs report.view_scoped, which vendor_admin does not
 * hold — the activity log is rendered as a locked panel naming that permission
 * (not as an empty table, which would be a lie).
 *
 * The prototype's On/Off chips were writable; here they are a read of the real
 * stored preference (POST /notifications/preferences is not wired in this wave),
 * so no switch pretends to save.
 */

const CHANNELS: { key: string; label: string }[] = [
  { key: 'in_app', label: 'In-app' },
  { key: 'email', label: 'Email' },
  { key: 'sms', label: 'SMS' },
  { key: 'whatsapp', label: 'WhatsApp' },
];

export default function SVSettingsPage() {
  const [prefs, setPrefs] = useState<SvNotificationPref[]>([]);
  const [notifs, setNotifs] = useState<SvNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [auditErr, setAuditErr] = useState<{ status?: number; code?: string; message: string } | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr('Not signed in.');
      setLoading(false);
      return;
    }
    Promise.all([svFinanceApi.notifPrefs(token), svFinanceApi.notifications(token)])
      .then(([p, n]) => {
        setPrefs(p.data ?? []);
        setNotifs(n.data?.notifications ?? []);
        setUnread(n.data?.unread ?? 0);
      })
      .catch((e) => setErr(reasonOf(e).message))
      .finally(() => setLoading(false));

    svFinanceApi.audit(token).catch((e) => setAuditErr(reasonOf(e)));
  }, []);

  /* Group the real (event_key × channel) rows into one row per event. */
  const events = Array.from(new Set(prefs.map((p) => p.event_key))).sort();

  return (
    <div>
      <SvPageHead
        title="Settings"
        sub="Notification preferences, activity log and the permission cap — I cannot grant a permission I do not hold (BR-004)."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvLocked
          title="Add a permitted user"
          reason="Single-user at launch (C54) — no user management for a Sub Vendor."
          who="Not permitted"
        />
        <SvLocked
          title="Edit role permissions"
          reason="Permissions are inherited from my Main Vendor; I cannot grant beyond my own held rights (cap)."
          who="Inherited"
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>Settings read failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        <SvTableHead title="Notification preferences" chip={`${events.length} types`} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Type</th>
                {CHANNELS.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    Loading…
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    No stored preference for this user yet — GET /notifications/preferences returned 0 rows. Defaults
                    apply server-side; nothing is invented here.
                  </td>
                </tr>
              ) : (
                events.map((ev) => {
                  const inApp = prefs.find((p) => p.event_key === ev && p.channel === 'in_app');
                  return (
                    <tr key={ev}>
                      <td>
                        <div className="cell-main">{ev.replace(/_/g, ' ')}</div>
                        {inApp && !inApp.enabled && <span className="chip warn">in-app off</span>}
                      </td>
                      {CHANNELS.map((c) => {
                        const row = prefs.find((p) => p.event_key === ev && p.channel === c.key);
                        return (
                          <td key={c.key}>
                            {row ? (
                              <SvChip tone={row.enabled ? 'primary' : ''}>{row.enabled ? 'On' : 'Off'}</SvChip>
                            ) : (
                              <span className="cell-sub">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="cell-sub">
                        {inApp?.updated_at ? `updated ${svDate(inApp.updated_at)}` : 'User preference'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="hint">
          Read of the stored preference (GET /notifications/preferences). in-app cannot be disabled server-side (C55);
          writing a preference (POST /notifications/preferences) is not wired in this wave, so no switch is clickable.
        </div>

        <SvTableHead title="In-app notifications" chip={`${unread} unread`} tone={unread ? 'warn' : 'primary'} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>When</th>
                <th>Event</th>
                <th>Title</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="cell-sub">
                    Loading…
                  </td>
                </tr>
              ) : notifs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="cell-sub">
                    No in-app notification for this user — GET /notifications returned notifications: [] (unread 0).
                  </td>
                </tr>
              ) : (
                notifs.map((n) => (
                  <tr key={n.id}>
                    <td className="cell-sub num">{svDate(n.created_at)}</td>
                    <td className="cell-sub">{n.event_key.replace(/_/g, ' ')}</td>
                    <td>
                      <div className="cell-main">{n.title ?? '—'}</div>
                      <div className="cell-sub">{n.body ?? '—'}</div>
                    </td>
                    <td>
                      <SvChip tone={n.read_at ? '' : 'warn'}>{n.read_at ? 'Read' : 'Unread'}</SvChip>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <SvTableHead title="Activity log" chip="locked" tone="warn" />
        <SvLocked
          title={
            auditErr?.status
              ? `GET /audit → ${auditErr.status}${auditErr.code ? ` ${auditErr.code}` : ''} · ${auditErr.message}`
              : auditErr
                ? `GET /audit failed · ${auditErr.message}`
                : 'Loading activity log…'
          }
          reason={
            auditErr?.code === 'SCOPE'
              ? `The real cause: GET /audit requires the platform scope, and this account has no tenant scope — the scope guard refuses it (403 ${auditErr.code} · "${auditErr.message}") before any permission check. Secondary note: this role also does not hold report.view_scoped. The activity log cannot be read, so no event row is invented.`
              : auditErr
                ? `The read was refused with ${auditErr.status ?? 'an error'}${auditErr.code ? ` ${auditErr.code}` : ''} · ${auditErr.message}. No event row is invented.`
                : 'Loading activity log…'
          }
          who={auditErr?.code === 'SCOPE' ? 'Needs platform scope' : 'Needs report.view_scoped'}
        />

        <SvBanner
          tone="info"
          title="Audit entries are immutable"
          body="Audit entries cannot be deleted from the UI — every event is retained for the platform audit trail (cross-role §23.4)."
        />
      </div>
    </div>
  );
}
