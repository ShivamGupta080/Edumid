'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen 08 "Students & Photos" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html`, ADD-ON 2
 * (`:7005-7214`). Live nav number is **08** (verified against `SV2_ROUTES`:
 * `01 Dashboard · 02 All Screens · 03 Today Board · 04 Schools · 05 School hub ·
 * 06 Project workspace · 07 Data hub · 08 Students & Photos`). The task text
 * called it "screen 07" — that is the parity-map ROW, and Go-to box `7` is the
 * Data hub (SvV2Screen06). Students & Photos opens from Go-to box `8`.
 *
 * Screen contract, in prototype order:
 *   head    "Students & photos" + "Full student sheet with photos. Columns follow
 *           your form settings. Click any cell to correct it, click a photo to
 *           upload or fix it."                                             (:7096)
 *   crumb   school › class › filter (n) — click resets class + filter   (:7087)
 *   bar 1   school select, class select, search, "Incomplete first",
 *           Undo (n), Form settings, Export CSV                          (:7097-7100)
 *   bar 2   All / Complete / Needs review / Incomplete / No photo / Deleted
 *           with counts                                                     (:7101)
 *   sheet   Photo · Adm no · Student name* · Father name* · Class · Roll* ·
 *           Date of birth* · Blood group · Mobile* · Photo status · Status ·
 *           Open — click any cell to correct it                         (:7072-7082)
 *   drawer  photo + name + status + missing fields + the field table + actions (:7174)
 *
 * API — real reads, no sample data:
 *   GET  /clients                                   subVendorApi.listClients   (api.ts:407)
 *   GET  /clients/:id/students/roster-counts        subVendorApi.rosterCounts  (api.ts:413)
 *   GET  /clients/:id/students                      subVendorApi.listStudents  (api.ts:422)
 *        → id, admission_no, roll_no, full_name, class_id, status, profile,
 *          custom_fields (data/students.service.ts:60-64)
 *   GET  /clients/:id/photos                        subVendorApi.listPhotos    (api.ts:428)
 *        → original_url, processed_url, match_key, ai_status, review_status
 *          (photos/photos.service.ts:71-75; the read is capped at 200 rows)
 *   PATCH  /clients/:clientId/students/:studentId   {name | class | roll}
 *        (data/students.controller.ts:27 · students.service.ts:140-297 — the
 *         data-hub aliases name/class/roll land on full_name / data_class+class_id
 *         / roll_no and the server re-runs its own checks)
 *   DELETE /clients/:clientId/students/:studentId   soft delete (C6)
 *        (data/students.controller.ts:34 · students.service.ts:367 — also erases
 *         the photo assets, which is why it cannot be undone)
 *
 * Written with a local fetch wrapper because `src/lib/api.ts` is not modified in
 * this task (its `request()` is module-private) — same pattern as SvV2Screen06.
 *
 * HONEST GAPS (named on screen, never faked):
 *   · no read lists SOFT-DELETED students (GET /clients/:id/students filters
 *     `deleted_at IS NULL`) → the Deleted tab count is "—" and its body says so
 *   · no restore/undelete endpoint exists → Undo can only reverse inline edits;
 *     after a delete the notice names the missing endpoint (never a fake undo)
 *   · form settings per school has no endpoint → the button navigates to
 *     screen 10 (Form settings) instead of faking a local field panel
 *   · photo upload/crop lives on the Data hub screen (POST /clients/:id/photos is
 *     wired there) → the drawer links to it instead of a dead upload button
 *   · `photo_assets.match_key` holds EITHER the student id or the admission
 *     number (students.service.ts:217) → both keys are tried, never one guess
 */

const API = '/api/v1';

/* ------------------------------------------------------------------ types */

interface Client {
  id: string;
  name: string;
  school_code: string;
}
interface RosterClass {
  class_id: string;
  class_name: string;
  student_count: string | number;
}
interface StudentRow {
  id: string;
  admission_no: string;
  roll_no?: string | number | null;
  full_name: string;
  class_id?: string | null;
  status?: string | null;
  profile?: unknown;
  custom_fields?: unknown;
}
interface PhotoRow {
  id: string;
  match_key: string | null;
  original_url?: string | null;
  processed_url?: string | null;
  ai_status: string | null;
  review_status: string | null;
}

type PhotoState = 'approved' | 'review' | 'processing' | 'failed' | 'none';
type RowStatus = 'Complete' | 'Needs review' | 'Incomplete';
type Filter = 'All' | 'Complete' | 'Needs review' | 'Incomplete' | 'No photo' | 'Deleted';
type SortKey = 'smart' | 'photo' | 'id' | 'name' | 'cls' | 'roll' | 'pstat' | 'stat';
type EditField = 'name' | 'cls' | 'roll';

const FILTERS: Filter[] = ['All', 'Complete', 'Needs review', 'Incomplete', 'No photo', 'Deleted'];

const PHOTO_LABEL: Record<PhotoState, string> = {
  approved: 'Approved',
  review: 'Needs review',
  processing: 'Processing',
  failed: 'Failed',
  none: 'Missing',
};
const PHOTO_CHIP: Record<PhotoState, string> = {
  approved: 'chip success',
  review: 'chip warn',
  processing: 'chip info',
  failed: 'chip danger',
  none: 'chip danger',
};

interface Row {
  s: StudentRow;
  photo: PhotoRow | null;
  photoState: PhotoState;
  photoUrl: string | null;
  className: string;
  classId: string | null;
  roll: string;
  father: string;
  mother: string;
  dob: string;
  gender: string;
  blood: string;
  mobile: string;
  missing: string[];
  status: RowStatus;
}

/* ---------------------------------------------------------------- helpers */

function asRec(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** students.profile / custom_fields — same reader SvV2Screen05 uses. */
function fact(profile: unknown, custom: unknown, ...keys: string[]): string {
  const p = asRec(profile);
  const c = asRec(custom);
  for (const k of keys) {
    const v = p?.[k] ?? c?.[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  }
  return '';
}

/** A local device path is not a URL — render no <img> (never a broken picture). */
function httpUrl(v: unknown): string | null {
  return typeof v === 'string' && /^https?:\/\//i.test(v) ? v : null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function q(v: string | number | null | undefined): string {
  return '"' + String(v ?? '').replace(/\s+/g, ' ').replace(/"/g, '""') + '"';
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Same header/base as api.ts's module-private `request()` (api.ts:12,241). */
async function write(
  token: string,
  path: string,
  init: { method: 'PATCH' | 'DELETE'; json?: unknown },
): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${API}${path}`, {
    method: init.method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    },
    body: init.json === undefined ? undefined : JSON.stringify(init.json),
  });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const msg = (body?.message as string) || (body?.code as string) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body;
}

/* ----------------------------------------------------------------- screen */

export default function SvV2Screen07({
  onNav,
  onSheet,
  focusClientId,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void) => void;
  /** Optional: a school handed over by My School (screen 41) "Students (N to fix)". */
  focusClientId?: string | null;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState<string>('');
  const [roster, setRoster] = useState<RosterClass[] | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [filter, setFilter] = useState<Filter>('All');
  const [classId, setClassId] = useState<string>('');
  const [qText, setQText] = useState('');
  const [pin, setPin] = useState(true);
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'smart', dir: 1 });

  const [editing, setEditing] = useState<{ id: string; field: EditField } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [drawer, setDrawer] = useState<string | null>(null);

  /** Only edits are reversible through a real endpoint (see the header note). */
  const [undoStack, setUndoStack] = useState<{ id: string; field: EditField; prev: string; label: string }[]>([]);

  /* ------------------------------------------------------------- read */

  /** Filter to apply once the school handed over by My School (41) is loaded. */
  const focusFilterRef = useRef<Filter | null>(null);

  /** My School (screen 41) "Students (N to fix)" → this school, problems first. */
  useEffect(() => {
    if (!focusClientId) return;
    focusFilterRef.current = 'Incomplete';
    setClientId(focusClientId);
  }, [focusClientId]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your students.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        if (dead) return;
        const list = (res.data ?? []) as Client[];
        setClients(list);
        setClientId((prev) => prev || (list[0]?.id ?? ''));
        if (!list.length) setLoading(false);
      } catch (e) {
        if (dead) return;
        setError(errText(e));
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  const loadSchool = useCallback(async (cid: string) => {
    const token = getToken();
    if (!token || !cid) return;
    setLoading(true);
    try {
      const [rc, st, ph] = await Promise.allSettled([
        subVendorApi.rosterCounts(token, cid),
        subVendorApi.listStudents(token, cid),
        subVendorApi.listPhotos(token, cid),
      ]);
      setRoster(rc.status === 'fulfilled' ? ((rc.value.data ?? []) as RosterClass[]) : null);
      if (st.status === 'fulfilled') setStudents((st.value.data ?? []) as unknown as StudentRow[]);
      else setError(st.reason instanceof Error ? st.reason.message : 'GET /clients/:id/students failed');
      setPhotos(ph.status === 'fulfilled' ? ((ph.value.data ?? []) as unknown as PhotoRow[]) : []);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!clientId) return;
    setFilter(focusFilterRef.current ?? 'All');
    focusFilterRef.current = null;
    setClassId('');
    setQText('');
    setDrawer(null);
    void loadSchool(clientId);
  }, [clientId, loadSchool]);

  /* ----------------------------------------------------------- derived */

  const classNames = useMemo(() => {
    const m = new Map<string, string>();
    (roster ?? []).forEach((c) => m.set(c.class_id, c.class_name));
    return m;
  }, [roster]);

  const photoByKey = useMemo(() => {
    const m = new Map<string, PhotoRow>();
    photos.forEach((p) => {
      if (p.match_key) m.set(String(p.match_key).trim().toLowerCase(), p);
    });
    return m;
  }, [photos]);

  const rows = useMemo<Row[]>(() => {
    return students.map((s) => {
      const byAdm = photoByKey.get(String(s.admission_no ?? '').trim().toLowerCase());
      const byId = photoByKey.get(String(s.id).trim().toLowerCase());
      const photo = byAdm ?? byId ?? null;
      let photoState: PhotoState = 'none';
      if (photo) {
        const ai = (photo.ai_status ?? '').toLowerCase();
        if (ai === 'failed') photoState = 'failed';
        else if (ai === 'queued' || ai === 'processing') photoState = 'processing';
        else if ((photo.review_status ?? '').toLowerCase() === 'approved') photoState = 'approved';
        else photoState = 'review';
      }
      const classIdVal = s.class_id ?? null;
      const className = classIdVal ? (classNames.get(classIdVal) ?? '—') : '—';
      const roll = s.roll_no === null || s.roll_no === undefined ? '' : String(s.roll_no);
      const father = fact(s.profile, s.custom_fields, 'father', 'father_name', 'fatherName');
      const mother = fact(s.profile, s.custom_fields, 'mother', 'mother_name', 'motherName');
      const dob = fact(s.profile, s.custom_fields, 'dob', 'date_of_birth');
      const gender = fact(s.profile, s.custom_fields, 'gender', 'sex');
      const blood = fact(s.profile, s.custom_fields, 'blood_group', 'bloodGroup');
      const mobile = fact(s.profile, s.custom_fields, 'parentMobile', 'parent_mobile', 'phone', 'mobile');

      /* prototype `missing()` (:7044) over its required set (:7017-7018):
         name, father, dob, mobile, class·roll. */
      const missing: string[] = [];
      if (!String(s.full_name ?? '').trim()) missing.push('Student name');
      if (!father) missing.push('Father name');
      if (!dob) missing.push('Date of birth');
      if (mobile.replace(/\D/g, '').slice(-10).length !== 10) missing.push('Mobile');
      if (!roll) missing.push('Class · Roll');

      const status: RowStatus =
        photoState === 'none' || missing.length ? 'Incomplete' : photoState === 'review' ? 'Needs review' : 'Complete';

      return {
        s,
        photo,
        photoState,
        photoUrl: httpUrl(photo?.processed_url) ?? httpUrl(photo?.original_url),
        className,
        classId: classIdVal,
        roll,
        father,
        mother,
        dob,
        gender,
        blood,
        mobile,
        missing,
        status,
      };
    });
  }, [students, photoByKey, classNames]);

  const byId = useCallback((id: string) => rows.find((r) => r.s.id === id) ?? null, [rows]);

  /** prototype rows() — school + class + search (:7061). */
  const base = useMemo(() => {
    const needle = qText.trim().toLowerCase();
    return rows.filter((r) => {
      if (classId && r.classId !== classId) return false;
      if (!needle) return true;
      return (
        r.s.id.toLowerCase().includes(needle) ||
        String(r.s.admission_no ?? '').toLowerCase().includes(needle) ||
        r.s.full_name.toLowerCase().includes(needle) ||
        r.father.toLowerCase().includes(needle)
      );
    });
  }, [rows, classId, qText]);

  const match = useCallback(
    (r: Row, f: Filter): boolean => {
      if (f === 'All' || f === 'Deleted') return true;
      if (f === 'No photo') return r.photoState === 'none';
      return r.status === f;
    },
    [],
  );

  const counts = useMemo(() => {
    const out: Record<Filter, number | null> = {
      All: base.length,
      Complete: 0,
      'Needs review': 0,
      Incomplete: 0,
      'No photo': 0,
      Deleted: null, // no endpoint lists soft-deleted students
    };
    FILTERS.forEach((f) => {
      if (f === 'All' || f === 'Deleted') return;
      out[f] = base.filter((r) => match(r, f)).length;
    });
    return out;
  }, [base, match]);

  /** prototype pri() — Incomplete (no photo first) → Needs review → Complete (:7058). */
  const pri = useCallback((r: Row): number => {
    if (r.status === 'Incomplete') return r.photoState === 'none' ? 0 : 1;
    if (r.status === 'Needs review') return 2;
    return 3;
  }, []);

  const visible = useMemo(() => {
    /* prototype's Deleted tab lists soft-deleted records only (:7064). No endpoint
       returns them, so the tab stays empty with an honest note — never the active roster. */
    if (filter === 'Deleted') return [];
    const list = base.filter((r) => match(r, filter));
    const keyOf = (r: Row): string | number => {
      switch (sort.k) {
        case 'photo':
          return { none: 0, review: 1, processing: 1, failed: 1, approved: 2 }[r.photoState];
        case 'id':
          return String(r.s.admission_no ?? '');
        case 'name':
          return r.s.full_name.toLowerCase();
        case 'cls':
          return r.className.toLowerCase();
        case 'roll':
          return Number(r.roll || 999999);
        case 'pstat':
          return { none: 0, review: 1, processing: 1, failed: 1, approved: 2 }[r.photoState];
        case 'stat':
          return pri(r);
        default:
          return 0;
      }
    };
    return [...list].sort((a, b) => {
      if (sort.k === 'smart') {
        if (pin) {
          const d = pri(a) - pri(b);
          if (d) return d;
        }
        return String(a.s.admission_no ?? '') < String(b.s.admission_no ?? '') ? -1 : 1;
      }
      const x = keyOf(a);
      const y = keyOf(b);
      if (x < y) return -1 * sort.dir;
      if (x > y) return 1 * sort.dir;
      return 0;
    });
  }, [base, filter, match, sort, pin, pri]);

  /* ----------------------------------------------------------- actions */

  const patch = useCallback(
    async (studentId: string, body: Record<string, unknown>) => {
      const token = getToken();
      if (!token || !clientId) throw new Error('Not signed in');
      await write(token, `/clients/${clientId}/students/${studentId}`, { method: 'PATCH', json: body });
    },
    [clientId],
  );

  const commitEdit = useCallback(async () => {
    if (!editing) return;
    const row = byId(editing.id);
    if (!row) {
      setEditing(null);
      return;
    }
    const raw = editValue.trim();
    const before = editing.field === 'name' ? row.s.full_name : editing.field === 'cls' ? row.className : row.roll;
    if (raw === String(before ?? '').trim()) {
      setEditing(null);
      return;
    }
    if (editing.field === 'name' && !raw) {
      setNotice('Student name cannot be empty — nothing was saved.');
      setEditing(null);
      return;
    }
    if (editing.field === 'roll' && raw && !/^\d+$/.test(raw)) {
      setNotice('Roll number must be a whole number — nothing was saved.');
      setEditing(null);
      return;
    }
    const body: Record<string, unknown> =
      editing.field === 'name'
        ? { name: raw }
        : editing.field === 'cls'
          ? { class: raw }
          : { roll: raw === '' ? null : Number(raw) };
    setBusy(true);
    try {
      await patch(editing.id, body);
      setUndoStack((prev) =>
        [...prev, { id: editing.id, field: editing.field, prev: String(before ?? ''), label: `${row.s.full_name} · ${editing.field}` }].slice(-20),
      );
      setNotice(`Saved ${editing.field === 'cls' ? 'class' : editing.field} for ${row.s.full_name}. The server re-ran its checks.`);
      setEditing(null);
      await loadSchool(clientId);
    } catch (e) {
      setNotice(`Not saved: ${errText(e)}`);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  }, [editing, editValue, byId, patch, clientId, loadSchool]);

  const undo = useCallback(async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) {
      setNotice('Nothing to undo. A deleted student cannot be restored — no endpoint exists.');
      return;
    }
    const row = byId(last.id);
    const body: Record<string, unknown> =
      last.field === 'name'
        ? { name: last.prev }
        : last.field === 'cls'
          ? { class: last.prev }
          : { roll: last.prev === '' ? null : Number(last.prev) };
    setBusy(true);
    try {
      await patch(last.id, body);
      setUndoStack((prev) => prev.slice(0, -1));
      setNotice(`Undone: ${row?.s.full_name ?? last.id} · ${last.field} back to “${last.prev || 'blank'}”.`);
      await loadSchool(clientId);
    } catch (e) {
      setNotice(`Undo failed: ${errText(e)}`);
    } finally {
      setBusy(false);
    }
  }, [undoStack, byId, patch, clientId, loadSchool]);

  const softDelete = useCallback(
    (row: Row) => {
      onSheet('Delete', `${row.s.full_name} · ${row.s.admission_no}`, () => {
        void (async () => {
          const token = getToken();
          if (!token || !clientId) return;
          setBusy(true);
          try {
            await write(token, `/clients/${clientId}/students/${row.s.id}`, { method: 'DELETE' });
            setDrawer(null);
            /* No restore endpoint exists: DELETE only sets deleted_at and erases
               the photo assets (students.service.ts:367-425), so this says the
               truth instead of offering an Undo that cannot work. */
            setNotice(
              `${row.s.full_name} deleted (soft). The server also erased the photo assets, and no restore endpoint exists yet — Undo cannot bring it back.`,
            );
            await loadSchool(clientId);
          } catch (e) {
            setNotice(`Delete failed: ${errText(e)}`);
          } finally {
            setBusy(false);
          }
        })();
      });
    },
    [onSheet, clientId, loadSchool],
  );

  const exportCsv = useCallback(() => {
    if (!visible.length) {
      setNotice('Nothing to export — this filter has no rows.');
      return;
    }
    const head = [
      'Adm no',
      'Student name',
      'Father name',
      'Mother name',
      'Class',
      'Roll',
      'Date of birth',
      'Gender',
      'Blood group',
      'Mobile',
      'Photo',
      'Status',
    ];
    const body = visible.map((r) => [
      r.s.admission_no ?? '',
      r.s.full_name ?? '',
      r.father,
      r.mother,
      r.className,
      r.roll,
      r.dob,
      r.gender,
      r.blood,
      r.mobile,
      PHOTO_LABEL[r.photoState],
      r.status,
    ]);
    const csv = [head, ...body].map((line) => line.map(q).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'students.csv';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 500);
    setNotice(`students.csv downloaded — ${visible.length} row(s) in the current filter.`);
  }, [visible]);

  /* ------------------------------------------------------------- render */

  const school = clients.find((c) => c.id === clientId) ?? null;
  const drawerRow = drawer ? byId(drawer) : null;

  const headBtn = (k: SortKey, label: string) => {
    const on = sort.k === k;
    return (
      <th
        key={k}
        role="button"
        tabIndex={0}
        data-a11="1"
        style={{ cursor: 'pointer', userSelect: 'none', color: on ? 'var(--primary)' : undefined }}
        onClick={() => setSort((p) => (p.k !== k ? { k, dir: 1 } : p.dir > 0 ? { k, dir: -1 } : { k: 'smart', dir: 1 }))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setSort((p) => (p.k !== k ? { k, dir: 1 } : p.dir > 0 ? { k, dir: -1 } : { k: 'smart', dir: 1 }));
        }}
        title="Click to sort. Click again to reverse. Third click returns to Incomplete first."
      >
        {label}
        {on ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}
      </th>
    );
  };

  const cell = (r: Row, field: EditField, value: string, bad = false) => {
    const isEdit = editing && editing.id === r.s.id && editing.field === field;
    if (isEdit) {
      return (
        <td key={field} style={{ padding: '4px 6px' }}>
          <input
            autoFocus
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => void commitEdit()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void commitEdit();
              if (e.key === 'Escape') setEditing(null);
            }}
            style={{
              width: '100%',
              minWidth: 110,
              padding: '4px 6px',
              border: '2px solid var(--primary)',
              borderRadius: 8,
              background: 'var(--surface)',
              color: 'var(--on-surface)',
              font: 'inherit',
            }}
          />
        </td>
      );
    }
    return (
      <td
        key={field}
        role="button"
        tabIndex={0}
        data-a11="1"
        title={bad ? 'Required — click to fix' : 'Click to correct'}
        onClick={() => {
          setEditing({ id: r.s.id, field });
          setEditValue(value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            setEditing({ id: r.s.id, field });
            setEditValue(value);
          }
        }}
        style={{
          cursor: 'text',
          background: bad ? 'var(--danger-container)' : undefined,
          color: bad ? 'var(--danger)' : undefined,
        }}
      >
        {value || '—'}
      </td>
    );
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Students &amp; photos</h1>
          <p>
            Full student sheet with photos. Columns follow your form settings. Click any cell to correct it, click a photo
            to open the student.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => onNav('formsettings')}>
            <Icon name="settings" size={15} /> Form settings
          </button>
          <button type="button" className="btn btn-primary btn-sm" data-a11="1" onClick={exportCsv}>
            <Icon name="download" size={15} /> Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <div className="grow">{error}</div>
        </div>
      )}
      {notice && (
        <div className="banner" style={{ marginTop: 16 }}>
          <div className="grow">{notice}</div>
          <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      {/* prototype crumb (:7087) — click resets class + filter */}
      <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', margin: '14px 0 8px' }}>
        <button
          type="button"
          data-a11="1"
          onClick={() => {
            setClassId('');
            setFilter('All');
          }}
          style={{ background: 'none', border: 0, color: 'var(--primary)', cursor: 'pointer', font: 'inherit', padding: 0 }}
        >
          {school?.name ?? '—'}
        </button>
        {' › '}
        <button
          type="button"
          data-a11="1"
          onClick={() => setFilter('All')}
          style={{ background: 'none', border: 0, color: 'var(--primary)', cursor: 'pointer', font: 'inherit', padding: 0 }}
        >
          {classId ? (classNames.get(classId) ?? '—') : 'All classes'}
        </button>
        {' › '}
        <b>
          {filter} ({filter === 'Deleted' ? '—' : visible.length})
        </b>
      </div>

      {/* bar 1 (:7097-7100) */}
      <div className="a11-bar">
        <select
          aria-label="School"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          style={{ minWidth: 220 }}
        >
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.school_code ? ` · ${c.school_code}` : ''}
            </option>
          ))}
        </select>
        <select aria-label="Class" value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">All classes</option>
          {(roster ?? []).map((c) => (
            <option key={c.class_id} value={c.class_id}>
              {c.class_name} ({c.student_count})
            </option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Search name, father or ID"
          value={qText}
          onChange={(e) => setQText(e.target.value)}
        />
        <label className="a11-ck">
          <input
            type="checkbox"
            checked={pin}
            onChange={(e) => {
              setPin(e.target.checked);
              setSort({ k: 'smart', dir: 1 });
            }}
          />{' '}
          Incomplete first
        </label>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          data-a11="1"
          aria-disabled={busy || !undoStack.length}
          title={
            undoStack.length
              ? 'Reverses your last inline edit with a real PATCH'
              : 'Nothing to undo yet. A deleted student cannot be restored — no endpoint exists.'
          }
          onClick={() => void undo()}
        >
          Undo{undoStack.length ? ` (${undoStack.length})` : ''}
        </button>
      </div>

      {/* bar 2 — status tabs (:7101) */}
      <div className="a11-bar">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            data-a11="1"
            className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter(f)}
          >
            {f} ({counts[f] === null ? '—' : counts[f]})
          </button>
        ))}
        <span className="a11-grow" />
        <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
          {loading ? 'Loading…' : `${visible.length} of ${base.length} in this class · ${rows.length} in the school`}
        </span>
      </div>

      {filter === 'Deleted' && (
        <div className="sv-note-box" style={{ marginBottom: 12 }}>
          No endpoint lists soft-deleted students: <code>GET /clients/:id/students</code> filters{' '}
          <code>deleted_at IS NULL</code> (<code>data/students.service.ts:63</code>), and no restore route exists. This tab
          shows “—” instead of a made-up list. Backend task: a deleted-roster read + a restore route.
        </div>
      )}

      <section className="card" style={{ marginTop: 4, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table className="data" style={{ width: '100%' }}>
            <thead>
              <tr>
                {headBtn('photo', 'Photo')}
                {headBtn('id', 'Adm no')}
                {headBtn('name', 'Student name *')}
                <th>Father name *</th>
                <th>Mother name</th>
                {headBtn('cls', 'Class')}
                {headBtn('roll', 'Roll *')}
                <th>Date of birth *</th>
                <th>Gender</th>
                <th>Blood group</th>
                <th>Mobile *</th>
                {headBtn('pstat', 'Photo status')}
                {headBtn('stat', 'Status')}
                <th />
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={14} className="cell-sub" style={{ padding: 20 }}>
                    Loading students…
                  </td>
                </tr>
              )}
              {!loading && filter === 'Deleted' && (
                <tr>
                  <td colSpan={14} className="cell-sub" style={{ padding: 20 }}>
                    Deleted students cannot be listed — no endpoint exists (see the note above).
                  </td>
                </tr>
              )}
              {!loading && filter !== 'Deleted' && !visible.length && (
                <tr>
                  <td colSpan={14} className="cell-sub" style={{ padding: 20 }}>
                    {rows.length ? 'No students match these filters.' : 'This school has no student records yet.'}
                  </td>
                </tr>
              )}
              {!loading &&
                visible.map((r) => (
                  <tr key={r.s.id}>
                    <td style={{ cursor: 'pointer' }} data-a11="1" onClick={() => setDrawer(r.s.id)} title="Open the student">
                      {r.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.photoUrl}
                          alt={`Photo of ${r.s.full_name}`}
                          width={34}
                          height={34}
                          style={{ borderRadius: 8, objectFit: 'cover', display: 'block' }}
                        />
                      ) : (
                        <span
                          className="av"
                          style={{
                            width: 34,
                            height: 34,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 8,
                            background: 'var(--surface-container-high)',
                            color: 'var(--on-surface-variant)',
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {initials(r.s.full_name)}
                        </span>
                      )}
                    </td>
                    <td
                      className="sv-mono"
                      role="button"
                      tabIndex={0}
                      data-a11="1"
                      style={{ cursor: 'pointer', color: 'var(--primary)', fontWeight: 600 }}
                      onClick={() => setDrawer(r.s.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setDrawer(r.s.id);
                      }}
                    >
                      {r.s.admission_no || '—'}
                    </td>
                    {cell(r, 'name', r.s.full_name, !String(r.s.full_name ?? '').trim())}
                    <td style={{ color: r.father ? undefined : 'var(--danger)' }}>{r.father || '—'}</td>
                    <td>{r.mother || '—'}</td>
                    {cell(r, 'cls', r.className === '—' ? '' : r.className)}
                    {cell(r, 'roll', r.roll, !r.roll)}
                    <td style={{ color: r.dob ? undefined : 'var(--danger)' }}>{r.dob || '—'}</td>
                    <td>{r.gender || '—'}</td>
                    <td>{r.blood || '—'}</td>
                    <td style={{ color: r.missing.includes('Mobile') ? 'var(--danger)' : undefined }}>{r.mobile || '—'}</td>
                    <td>
                      <span className={PHOTO_CHIP[r.photoState]}>{PHOTO_LABEL[r.photoState]}</span>
                    </td>
                    <td>
                      <span
                        className={`chip ${r.status === 'Complete' ? 'success' : r.status === 'Incomplete' ? 'danger' : 'warn'}`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        data-a11="1"
                        onClick={() => setDrawer(r.s.id)}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="sv2-note" style={{ marginTop: 12 }}>
        Editable here: student name, class and roll (real <code>PATCH /clients/:clientId/students/:studentId</code>). Class
        text is matched to this school’s roster classes by the server — a class the roster does not have clears the link and
        flags “Invalid class”. Photo status comes from <code>GET /clients/:id/photos</code>, which is capped at 200 rows.
      </p>

      {/* drawer (:7174) */}
      {drawerRow && (
        <div className="a11-modal" onMouseDown={(e) => e.target === e.currentTarget && setDrawer(null)}>
          <div className="a11-sheet" role="dialog" aria-modal="true">
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
              {drawerRow.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={drawerRow.photoUrl}
                  alt={`Photo of ${drawerRow.s.full_name}`}
                  width={120}
                  height={120}
                  style={{ borderRadius: 12, objectFit: 'cover', flex: '0 0 auto' }}
                />
              ) : (
                <div
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: 12,
                    background: 'var(--surface-container-high)',
                    color: 'var(--on-surface-variant)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 28,
                    fontWeight: 700,
                    flex: '0 0 auto',
                  }}
                >
                  {initials(drawerRow.s.full_name)}
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: '0 0 6px', fontSize: 19 }}>{drawerRow.s.full_name || '—'}</h3>
                <span
                  className={`chip ${drawerRow.status === 'Complete' ? 'success' : drawerRow.status === 'Incomplete' ? 'danger' : 'warn'}`}
                >
                  {drawerRow.status}
                </span>{' '}
                <span className="chip">{PHOTO_LABEL[drawerRow.photoState]}</span>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>
                  {school?.name ?? '—'} · {drawerRow.className}
                </p>
                <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                  {drawerRow.missing.length ? (
                    <>
                      Missing or invalid: <b>{drawerRow.missing.join(', ')}</b>
                    </>
                  ) : (
                    'All required fields are valid.'
                  )}
                  {drawerRow.photoState === 'none' ? ' Photo missing.' : ''}
                </p>
              </div>
            </div>

            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table className="data" style={{ width: '100%' }}>
                <tbody>
                  {(
                    [
                      ['Admission no', drawerRow.s.admission_no || '—'],
                      ['Class', drawerRow.className],
                      ['Roll', drawerRow.roll || '—'],
                      ['Father name', drawerRow.father || '—'],
                      ['Mother name', drawerRow.mother || '—'],
                      ['Date of birth', drawerRow.dob || '—'],
                      ['Gender', drawerRow.gender || '—'],
                      ['Blood group', drawerRow.blood || '—'],
                      ['Mobile', drawerRow.mobile || '—'],
                      ['Photo', PHOTO_LABEL[drawerRow.photoState]],
                      ['Roster status', drawerRow.s.status || '—'],
                      ['Student id', drawerRow.s.id],
                    ] as [string, string][]
                  ).map(([k, v]) => (
                    <tr key={k}>
                      <th style={{ width: 170, textAlign: 'left', fontWeight: 600 }}>{k}</th>
                      <td className={k === 'Student id' ? 'sv-mono cell-sub' : undefined}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="a11-bar" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-primary btn-sm" data-a11="1" onClick={() => onNav('ao-data')}>
                Upload or fix photo
              </button>
              <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => onNav('clients')}>
                Open school
              </button>
              <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => onNav('formsettings')}>
                Form settings
              </button>
              <button
                type="button"
                className="btn btn-sm"
                data-a11="1"
                style={{ background: 'var(--danger)', color: '#fff' }}
                aria-disabled={busy}
                onClick={() => softDelete(drawerRow)}
              >
                <Icon name="trash" size={15} /> Delete (soft)
              </button>
              <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => setDrawer(null)}>
                Close
              </button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--on-surface-variant)', margin: '10px 0 0', lineHeight: 1.5 }}>
              Photo upload and cropping are wired on the Data hub screen (screen 07), which calls{' '}
              <code>POST /clients/:id/photos</code>. Assign FE, recapture, compare photo and history from the prototype’s
              drawer have no endpoint yet — they are not shown rather than faked.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
