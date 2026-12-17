'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import { SvPageHead, SvBanner, SvFlagged, mapLimit, sumRoster } from '@/components/sub-vendor/SvShared';

/**
 * Data & Photos — port of sub_vendor_console.html SV_screenData.
 * Real per-client data: /students/roster-counts, /photos, /imports (all
 * client-scoped, server-side ownership). The AI photo-match batch status
 * (Success / Needs review / Failed) has no vendor-scoped endpoint, so that
 * panel is FLAGGED honest. Bulk upload routes to the shared wizard at
 * /sub-vendor/bulk-upload.
 */

interface ClientData {
  id: string;
  name: string;
  students: number;
  photos: number;
  imports: number;
}

export default function SVDataPage() {
  const [rows, setRows] = useState<ClientData[]>([]);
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
        const list = (c.data ?? []).map((s) => ({ id: s.id, name: s.name, students: 0, photos: 0, imports: 0 }));
        // Show rows immediately; fill per-client counts lazily (bounded
        // concurrency so hundreds of schools never flood the DB pool).
        setRows(list);
        setLoading(false);
        await mapLimit(list, 4, async (s, idx) => {
          let students = 0, photos = 0, imports = 0;
          try {
            const rc = await subVendorApi.rosterCounts(token, s.id);
            students = sumRoster(rc);
          } catch { /* honest 0 */ }
          try { photos = (await subVendorApi.listPhotos(token, s.id)).data?.length ?? 0; } catch { /* honest 0 */ }
          try { imports = (await subVendorApi.listImports(token, s.id)).data?.length ?? 0; } catch { /* honest 0 */ }
          setRows((prev) => prev.map((r, j) => (j === idx ? { ...r, students, photos, imports } : r)));
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load data');
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <SvPageHead
        title="Data & photos"
        sub="Bulk import + photo matching (Admission No → Roll No) · data for my own projects only."
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <div className="grid-12">
          <div className="card span-6">
            <div className="card-head"><div className="card-title">Bulk import</div></div>
            <div className="filter-row">
              <Link className="btn btn-outline" href="/sub-vendor/bulk-upload">
                <Icon name="upload" size={16} /> Import student data (CSV)
              </Link>
              <Link className="btn btn-outline" href="/sub-vendor/bulk-upload">
                <Icon name="camera" size={16} /> Upload photo archive
              </Link>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              Photos are matched to students by Admission No → Roll No. Real student PII is never stored client-side.
            </div>
          </div>
          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">AI photo-match queue</div>
              <span className="card-action chip">Flagged</span>
            </div>
            <div className="empty">
              <Icon name="userCheck" size={36} />
              <div className="empty-title">Batch status not available for vendor scope</div>
              <div>No vendor-scoped AI photo-match batch endpoint exists — success / needs-review / failed counts render when it lands.</div>
            </div>
          </div>
        </div>

        <div className="sv-table-head">
          <h2>Clients & data</h2>
          <span className="spacer" />
        </div>

        {loading ? (
          <div className="empty"><Icon name="database" size={40} /><div className="empty-title">Loading…</div></div>
        ) : rows.length === 0 ? (
          <SvFlagged icon="database" title="No clients with data yet" note="No schools are assigned to you, so there is no data to show. Assigned clients will appear here." />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>School</th>
                  <th>Roster</th>
                  <th>Photos</th>
                  <th>Imports</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><div className="cell-main">{r.name}</div><div className="cell-sub num">{r.id}</div></td>
                    <td className="num">{r.students}</td>
                    <td className="num">{r.photos}</td>
                    <td className="num">{r.imports}</td>
                    <td>
                      <div className="row-actions">
                        <Link className="btn btn-sm btn-tonal" href="/sub-vendor/students">Roster</Link>
                        <Link className="btn btn-sm btn-outline" href="/sub-vendor/bulk-upload">Import</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <SvBanner tone="info" title="Own scope only" body="BR-004 — I only see my own clients' data. No parent/sibling drill-in." />
      </div>
    </div>
  );
}
