'use client';

import { useEffect, useState } from 'react';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import { SvPageHead, SvBanner, SvKpi } from '@/components/sub-vendor/SvShared';

/**
 * Students & Photos — port of sub_vendor_console.html SV_screenStudents.
 * Real data: GET /clients (own) + per-client GET /clients/:id/students.
 * Roster rows are the student's identity (admission_no / roll_no / full_name /
 * photo_url) from the real students table, client-scoped server-side.
 */

interface StudentRow {
  id: string;
  school: string;
  admission_no: string;
  full_name: string;
  roll_no: string | null;
  photo_url: string | null;
}

export default function SVStudentsPage() {
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [schools, setSchools] = useState<string[]>([]);
  const [school, setSchool] = useState<string>('all');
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
        const list = c.data ?? [];
        setSchools(list.map((s) => s.name));
        const all: StudentRow[] = [];
        for (const cl of list) {
          try {
            const st = await subVendorApi.listStudents(token, cl.id);
            for (const s of st.data ?? []) {
              all.push({ id: s.id, school: cl.name, admission_no: s.admission_no, full_name: s.full_name, roll_no: s.roll_no ?? null, photo_url: s.photo_url ?? null });
            }
          } catch {
            /* per-client roster unavailable — skip honestly */
          }
        }
        setRows(all);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load students');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = school === 'all' ? rows : rows.filter((r) => r.school === school);
  const withPhoto = filtered.filter((r) => r.photo_url).length;

  return (
    <div>
      <SvPageHead title="Students & photos" sub="Roster for my own clients (BR-004) · capture, correct and review photo state." />
      <SvBanner tone="info" title="Own scope only" body="Only my own clients' students are listed. No parent/sibling data." />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="sv-kpis" style={{ marginTop: 20 }}>
        <SvKpi label="Students in scope" icon="graduationCap" value={loading ? '…' : String(rows.length)} compare="Sum of per-client rosters" />
        <SvKpi label="With photo" icon="camera" value={loading ? '…' : String(withPhoto)} compare="photo_url set" />
      </div>

      <div className="filter-row" style={{ marginTop: 20 }}>
        <label className="field">
          <select value={school} onChange={(e) => setSchool(e.target.value)}>
            <option value="all">All schools</option>
            {schools.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <span className="cell-sub">{filtered.length} students</span>
      </div>

      {loading ? (
        <div className="card" style={{ marginTop: 16 }}><div className="empty"><Icon name="graduationCap" size={40} /><div className="empty-title">Loading…</div></div></div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="empty">
            <Icon name="graduationCap" size={40} />
            <div className="empty-title">No students yet</div>
            <div>No roster rows for your assigned clients from the real per-client students endpoint.</div>
          </div>
        </div>
      ) : (
        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table className="data">
            <thead>
              <tr>
                <th>School</th>
                <th>Admission No</th>
                <th>Name</th>
                <th>Roll</th>
                <th>Photo</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td className="cell-sub">{s.school}</td>
                  <td className="cell-main num">{s.admission_no}</td>
                  <td className="cell-main">{s.full_name}</td>
                  <td className="num">{s.roll_no ?? '—'}</td>
                  <td>{s.photo_url ? <span className="chip success">✓</span> : <span className="chip warn">No</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
