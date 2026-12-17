'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import { SvPageHead, SvLocked, SvFilterNote, mapLimit, sumRoster } from '@/components/sub-vendor/SvShared';

/**
 * My School (clients) — port of sub_vendor_console.html SV_screenClients.
 * Real data: GET /clients (own clients, vendor scope) + per-client
 * /students/roster-counts. The endpoint returns only id/school_code/name, so
 * Principal / GSTIN / Status render "—" honestly (not fabricated). Add-client
 * and Request-change are flagged (the create/change forms are outside this
 * Operations slice; POST /clients does exist for the create).
 */

interface ClientRow {
  id: string;
  name: string;
  school_code: string;
  students: number;
}

export default function SVClientsPage() {
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const c = await subVendorApi.listClients(token);
        const list = (c.data ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          school_code: s.school_code,
          students: 0,
        }));
        // Show the list immediately; fill per-client counts lazily (bounded
        // concurrency so 300+ schools never flood the DB pool).
        setRows(list);
        setLoading(false);
        await mapLimit(list, 4, async (s, idx) => {
          let students = 0;
          try {
            const rc = await subVendorApi.rosterCounts(token, s.id);
            students = sumRoster(rc);
          } catch {
            /* per-client count unavailable — stay honest at 0 */
          }
          setRows((prev) => prev.map((r, j) => (j === idx ? { ...r, students } : r)));
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load schools');
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <SvPageHead
        title="My School"
        sub="Schools owned by me (workflow 19.3, own scope) — each Principal gets a login with credentials by email + SMS."
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvLocked title="Manage staff for this account" reason="Single-user at launch (C54, §14.13). No staff management screen for Sub Vendor — contrast with Main Vendor." who="No staff" />

        <div className="sv-table-head">
          <h2>My School</h2>
          <span className="chip primary">{rows.length} owned by me</span>
        </div>

        {loading ? (
          <div className="empty"><Icon name="school" size={40} /><div className="empty-title">Loading…</div></div>
        ) : rows.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="school" size={40} />
              <div className="empty-title">No schools assigned yet</div>
              <div>Your Main Vendor will assign schools to you. You can request an assignment change, but only the Main Vendor can assign.</div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>School</th>
                  <th>ID</th>
                  <th>GSTIN</th>
                  <th>Students</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell-main">{c.name}</div>
                      <div className="cell-sub">{c.school_code}</div>
                    </td>
                    <td className="cell-sub num">{c.id}</td>
                    <td className="cell-sub num">—</td>
                    <td className="num">{c.students}</td>
                    <td><span className="chip">—</span></td>
                    <td>
                      <div className="row-actions">
                        <Link className="btn btn-sm btn-tonal" href="/sub-vendor/projects">Projects</Link>
                        <Link className="btn btn-sm btn-outline" href="/sub-vendor/students">Roster</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <SvLocked title="View parent Main Vendor's direct clients" reason="BR-004 — a Sub Vendor can never read its parent's own clients or sibling Sub Vendors' data." who="Hidden" />
        <SvLocked title="Add a client / request an assignment change" reason="Client creation and school assignment belong to the Main Vendor (C43). No vendor-scoped create/change-request endpoint is exposed to this role." who="Main Vendor" />
      </div>
    </div>
  );
}
