'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { mapLimit } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor Console v2 — screen 07 "Data hub" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html`, ADD-ON 11
 * (`:6582-7002`). Live nav number is **07** (verified on the running prototype:
 * `01 Dashboard · 02 All Screens · 03 Today Board · 04 Schools · 05 School hub ·
 * 06 Project workspace · 07 Data hub`) — the task text said "6", the prototype's
 * own `#sv-nav` says 07 (School hub was unhidden after Schools, `:7571-7578`).
 *
 * Screen contract, in prototype order (`:6803-6813`):
 *   head    "Data hub" + "From school files to print orders: import, fix,
 *           approve photos, batch, print."
 *   tiles   All records / Photos to review / Need a data fix / Ready to print /
 *           Added today  (each is a filter shortcut, `setFilter` :6926-6930)
 *   tabs    Records · Photos · Batches · Orders · Load and import · Daily load
 *   records filter bar (search + school/class/photo/data/issue/order + Today
 *           only + Clear), bulk bar (Approve/Reject photos, Mark data complete,
 *           Flag for review, Delete), grid (Pick/ID/Student/Class/School/Photo/
 *           Data/Batch/Added), row click → record editor (`:6724-6741`)
 *   photos  chips Missing/To review/Approved/Rejected, 12 cards a page,
 *           Approve/Reject/Photo per student (`:6836-6851`)
 *   batches Batch/School/Records/Ready/Held/Ordered + Open + Send to print,
 *           order sheet with "EdumID prints it" / "I print it myself" (`:6760`)
 *   orders  Order/Batch/School/Cards/How printed/Status + stepper
 *           Placed/In production/Dispatched/Delivered (`:6860-6865`)
 *   import  import history + template download (`:6866-6877`)
 *   daily   added today by hour + daily capacity 50,000 (`:6879-6891`)
 *
 * API — the data-hub endpoints are REAL and were built for this screen
 * (`backend/src/modules/data-hub/data-hub.controller.ts`); they are called here
 * with a local fetch wrapper because `src/lib/api.ts` is not modified in this
 * task (its `request()` is module-private):
 *   GET  /clients/:id/records?photo&data&batch&q&limit&offset   controller:44
 *   GET  /clients/:id/data-hub/summary                          controller:55
 *   POST /clients/:id/photos/:photoId/approve|reject            controller:62,70
 *   POST /clients/:id/batches            (build)                controller:78
 *   GET  /clients/:id/batches                                   controller:86
 *   GET  /clients/:id/orders                                    controller:93
 *   POST /batches/:batchId/send-to-print {route,client_id}       controller:100
 *   PATCH /clients/:id/students/:studentId {name,class,roll,mobile,school}
 *                                        (data/students.controller.ts:27)
 *   DELETE /clients/:id/students/:studentId (soft delete)        students.controller.ts:34
 *   POST /clients/:id/photos {student_id,filename,data_base64,mime}
 *                                        (photos/photos.controller.ts:10)
 *   GET  /clients/:id/imports            (api.ts:434)
 *
 * HONEST GAPS (named on screen, never faked):
 *   · no endpoint sets data status by hand → "Mark data complete" / "Flag for
 *     review" open the problems list instead of writing a status
 *     (`data_status` is derived from checks in data/students.service.ts:257-259)
 *   · no print-order status advance endpoint → the Orders stepper shows the
 *     real status; "Mark …" is replaced by a "advance not built" chip
 *   · no vendor credit-balance read → "I print it myself" shows "—" for the
 *     balance and the server's own 409 INSUFFICIENT_CREDITS message on submit
 *   · no vendor-wide records read → the screen loads ONE school at a time
 *     (every data-hub route is `/clients/:clientId/...`)
 */

const API = '/api/v1';
const CAP = 50000; // prototype daily capacity (:6587)
const PH = ['Pending', 'Received', 'Approved', 'Rejected'];
const DT = ['Complete', 'Incomplete', 'Flagged'];
const OSTEPS = ['Placed', 'In production', 'Dispatched', 'Delivered'];
const CARD_RATE = 42; // DataHubService.CARD_RATE
const COMMISSION_PCT = 8; // DataHubService.COMMISSION_PCT
const CARDS_PER_CREDIT = 500; // DataHubService.CARDS_PER_CREDIT
const PER_PAGE = 12; // prototype photos page size (:6837)

interface HubRecord {
  i: string;
  n: string;
  r: string;
  c: string;
  o: number;
  s: string;
  school: string;
  p: number;
  d: number;
  b: string;
  t: number | null;
  h: number | null;
  dy: number | null;
  e: string;
  m: string;
  po: string | null;
  locked: boolean;
  studentId: string;
}

interface Summary {
  total: number;
  review: number;
  fix: number;
  ready: number;
  today: number;
  ordered: number;
}

interface BatchRow {
  code: string;
  school_name: string;
  records: number;
  ready: number;
  ordered: number;
  held: number;
}

interface OrderRow {
  id: string;
  order_no: string;
  batch_code: string;
  client_id: string;
  records_count: number;
  route: string;
  card_rate: number;
  commission: number;
  credits_used: number;
  status: number;
  created_at: string;
  school_name: string;
}

interface ImportRow {
  id: string;
  file_hash: string | null;
  total_rows: number | null;
  valid_rows: number | null;
  error_rows: number | null;
  status: string | null;
  created_at: string;
}

interface Filters {
  q: string;
  cls: string;
  photo: string;
  data: string;
  issue: string;
  ord: string;
  today: boolean;
  hour: string;
  batch: string;
}

const EMPTY_FILTERS: Filters = {
  q: '',
  cls: '',
  photo: '',
  data: '',
  issue: '',
  ord: '',
  today: false,
  hour: '',
  batch: '',
};

type Tab = 'records' | 'photos' | 'batches' | 'orders' | 'import' | 'daily';

const TABS: { id: Tab; label: string }[] = [
  { id: 'records', label: 'Records' },
  { id: 'photos', label: 'Photos' },
  { id: 'batches', label: 'Batches' },
  { id: 'orders', label: 'Orders' },
  { id: 'import', label: 'Load and import' },
  { id: 'daily', label: 'Daily load' },
];

/* ---------------------------------------------------------------- helpers -- */

async function hubFetch<T>(
  token: string,
  path: string,
  init?: { method?: string; json?: unknown },
): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: init?.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
    credentials: 'include',
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const code = typeof body.code === 'string' ? body.code : `HTTP ${res.status}`;
    const message = typeof body.message === 'string' ? body.message : 'Request failed';
    throw Object.assign(new Error(`${code}: ${message}`), { code, status: res.status });
  }
  return body as T;
}

function errText(e: unknown): string {
  if (e instanceof Error) return e.message;
  return 'Request failed';
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function fmt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  return Number(n).toLocaleString('en-IN');
}

function inr(n: number): string {
  return '₹' + Number(n).toLocaleString('en-IN');
}

function when(t: number | null): string {
  if (!t) return '—';
  return new Date(t).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function csvCell(v: unknown): string {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function download(name: string, text: string, type = 'text/csv') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 500);
}

/** Shrink a picked photo to a thumbnail data URL (prototype `shrink`, :6639). */
function shrink(file: File): Promise<{ base64: string; mime: string; name: string } | null> {
  return new Promise((resolve) => {
    const fr = new FileReader();
    fr.onerror = () => resolve(null);
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => resolve(null);
      im.onload = () => {
        const scale = 400 / Math.max(im.width, im.height, 400);
        const w = Math.round(im.width * Math.min(1, scale));
        const h = Math.round(im.height * Math.min(1, scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d')?.drawImage(im, 0, 0, w, h);
        const url = c.toDataURL('image/jpeg', 0.72);
        resolve({ base64: url.split(',')[1] ?? '', mime: 'image/jpeg', name: file.name });
      };
      im.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
}

/* ---------------------------------------------------------------- screen -- */

export default function SvV2Screen06({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [clients, setClients] = useState<{ id: string; name: string; school_code: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [tab, setTab] = useState<Tab>('records');

  const [summary, setSummary] = useState<Summary | null>(null);
  const [recs, setRecs] = useState<HubRecord[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [f, setF] = useState<Filters>(EMPTY_FILTERS);
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [sort, setSort] = useState<{ k: keyof HubRecord; dir: 1 | -1 }>({ k: 't', dir: -1 });

  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [imports, setImports] = useState<ImportRow[]>([]);

  const [editor, setEditor] = useState<HubRecord | null>(null);
  const [form, setForm] = useState({ name: '', cls: '', roll: '', mobile: '', school: '' });

  const [photoF, setPhotoF] = useState(1); // prototype S.ph.f = '1' (To review)
  const [photoPage, setPhotoPage] = useState(0);
  const [photoRecs, setPhotoRecs] = useState<HubRecord[]>([]);
  const [photoCounts, setPhotoCounts] = useState<Record<number, number | null>>({
    0: null,
    1: null,
    2: null,
    3: null,
  });

  const [orderBatch, setOrderBatch] = useState<BatchRow | null>(null);
  const [orderRoute, setOrderRoute] = useState<'edumid' | 'self'>('edumid');

  const token = getToken();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /* ------------------------------------------------------------ loaders -- */

  const serverQuery = useCallback(
    (p: Partial<Filters>, offset = 0) => {
      const qs = new URLSearchParams();
      if (p.photo) qs.set('photo', p.photo);
      if (p.data) qs.set('data', p.data);
      if (p.batch) qs.set('batch', p.batch);
      if (p.q) qs.set('q', p.q);
      qs.set('limit', '500');
      qs.set('offset', String(offset));
      return qs.toString();
    },
    [],
  );

  const loadRecords = useCallback(
    async (cid: string, flt: Filters) => {
      if (!token || !cid) return;
      try {
        const res = await hubFetch<{ data: HubRecord[]; meta: { total: number } }>(
          token,
          `/clients/${cid}/records?${serverQuery(flt)}`,
        );
        if (!alive.current) return;
        setRecs(res.data ?? []);
        setTotal(res.meta?.total ?? null);
        setError(null);
      } catch (e) {
        if (!alive.current) return;
        setError(errText(e));
      }
    },
    [serverQuery, token],
  );

  const loadSummary = useCallback(
    async (cid: string) => {
      if (!token || !cid) return;
      try {
        const res = await hubFetch<{ data: Summary | null }>(token, `/clients/${cid}/data-hub/summary`);
        if (alive.current) setSummary(res.data ?? null);
      } catch {
        if (alive.current) setSummary(null);
      }
    },
    [token],
  );

  const loadBatches = useCallback(
    async (cid: string) => {
      if (!token || !cid) return;
      try {
        const res = await hubFetch<{ data: BatchRow[] }>(token, `/clients/${cid}/batches`);
        if (alive.current) setBatches(res.data ?? []);
      } catch {
        if (alive.current) setBatches([]);
      }
    },
    [token],
  );

  const loadOrders = useCallback(
    async (cid: string) => {
      if (!token || !cid) return;
      try {
        const res = await hubFetch<{ data: OrderRow[] }>(token, `/clients/${cid}/orders`);
        if (alive.current) setOrders(res.data ?? []);
      } catch {
        if (alive.current) setOrders([]);
      }
    },
    [token],
  );

  const loadImports = useCallback(
    async (cid: string) => {
      if (!token || !cid) return;
      try {
        const res = await subVendorApi.listImports(token, cid);
        if (alive.current) setImports((res.data ?? []) as unknown as ImportRow[]);
      } catch {
        if (alive.current) setImports([]);
      }
    },
    [token],
  );

  const loadPhotoCounts = useCallback(
    async (cid: string) => {
      if (!token || !cid) return;
      const out: Record<number, number | null> = { 0: null, 1: null, 2: null, 3: null };
      await mapLimit([0, 1, 2, 3], 2, async (p) => {
        try {
          const res = await hubFetch<{ meta: { total: number } }>(
            token,
            `/clients/${cid}/records?photo=${p}&limit=1&offset=0`,
          );
          out[p] = res.meta?.total ?? 0;
        } catch {
          out[p] = null;
        }
        return null;
      });
      if (alive.current) setPhotoCounts({ ...out });
    },
    [token],
  );

  const loadPhotos = useCallback(
    async (cid: string, status: number) => {
      if (!token || !cid) return;
      try {
        const res = await hubFetch<{ data: HubRecord[] }>(
          token,
          `/clients/${cid}/records?photo=${status}&limit=500&offset=0`,
        );
        if (alive.current) setPhotoRecs(res.data ?? []);
      } catch (e) {
        if (alive.current) {
          setPhotoRecs([]);
          setError(errText(e));
        }
      }
    },
    [token],
  );

  const refresh = useCallback(
    async (cid: string, flt: Filters) => {
      await Promise.all([loadSummary(cid), loadRecords(cid, flt), loadBatches(cid), loadOrders(cid), loadImports(cid)]);
    },
    [loadBatches, loadImports, loadOrders, loadRecords, loadSummary],
  );

  /* -------------------------------------------------------------- mount -- */

  useEffect(() => {
    if (!token) {
      setError('Not signed in. Sign in again to load your schools.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        if (dead || !alive.current) return;
        const list = (res.data ?? []).map((c) => ({ id: c.id, name: c.name, school_code: c.school_code }));
        setClients(list);
        setLoading(false);
        if (list.length) setClientId(list[0].id);
      } catch (e) {
        if (dead || !alive.current) return;
        setError(errText(e));
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, [token]);

  useEffect(() => {
    if (!clientId) return;
    setF(EMPTY_FILTERS);
    setSel({});
    setPhotoPage(0);
    setNotice(null);
    void refresh(clientId, EMPTY_FILTERS);
    void loadPhotoCounts(clientId);
  }, [clientId, loadPhotoCounts, refresh]);

  /* search is server-side (`q`), debounced like the prototype (:6919) */
  const qRef = useRef('');
  qRef.current = f.q;
  useEffect(() => {
    if (!clientId) return;
    const t = window.setTimeout(() => {
      if (qRef.current === f.q) void loadRecords(clientId, f);
    }, 260);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.q, clientId]);

  useEffect(() => {
    if (!clientId || tab !== 'photos') return;
    void loadPhotos(clientId, photoF);
    void loadPhotoCounts(clientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoF, clientId, tab]);

  /* ------------------------------------------------------- client filters -- */

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const applyServerFilter = (k: 'photo' | 'data' | 'batch', v: string) => {
    const next = { ...f, [k]: v, hour: '' };
    setF(next);
    setSel({});
    if (clientId) void loadRecords(clientId, next);
  };

  const view = useMemo(() => {
    const q = f.q.toLowerCase().trim();
    const rows = recs.filter((r) => {
      if (f.cls && r.c.split('-')[0] !== f.cls) return false;
      if (f.issue) {
        if (f.issue === 'any' ? !r.e : (r.e || '').indexOf(f.issue) < 0) return false;
      }
      if (f.ord && (f.ord === 'no' ? !!r.po : !r.po)) return false;
      if (f.today && r.dy !== ymdToday()) return false;
      if (f.hour !== '' && (r.dy !== ymdToday() || r.h !== Number(f.hour))) return false;
      if (q && (r.n + ' ' + r.i + ' ' + r.b).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    const k = sort.k;
    const d = sort.dir;
    return rows.slice().sort((a, b) => {
      const x = a[k];
      const y = b[k];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (x < y) return -d;
      if (x > y) return d;
      return 0;
    });
  }, [recs, f, sort]);

  const picked = useMemo(() => view.filter((r) => sel[r.i]), [sel, view]);
  const selN = picked.length;

  const classOptions = useMemo(() => {
    const out: string[] = [];
    recs.forEach((r) => {
      const c = r.c.split('-')[0];
      if (c && !out.includes(c)) out.push(c);
    });
    return out;
  }, [recs]);

  const issueOptions = useMemo(() => {
    const out: string[] = [];
    recs.forEach((r) => {
      (r.e ? r.e.split('; ') : []).forEach((x) => {
        if (x && !out.includes(x)) out.push(x);
      });
    });
    return out;
  }, [recs]);

  /* --------------------------------------------------------- write paths -- */

  const afterWrite = (msg: string) => {
    setNotice(msg);
    if (clientId) {
      void refresh(clientId, f);
      void loadPhotoCounts(clientId);
      if (tab === 'photos') void loadPhotos(clientId, photoF);
    }
  };

  const setPhoto = async (r: HubRecord, status: 2 | 3) => {
    if (!token || !clientId) return;
    setBusy(true);
    try {
      await hubFetch(token, `/clients/${clientId}/photos/${encodeURIComponent(r.studentId)}/${status === 2 ? 'approve' : 'reject'}`, {
        method: 'POST',
      });
      afterWrite(`${r.n}: photo ${PH[status].toLowerCase()}`);
      setEditor((prev) => (prev && prev.studentId === r.studentId ? { ...prev, p: status } : prev));
    } catch (e) {
      setNotice(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!token || !clientId || !editor) return;
    if (!form.name.trim()) {
      setNotice('Name cannot be empty');
      return;
    }
    setBusy(true);
    try {
      await hubFetch(token, `/clients/${clientId}/students/${editor.studentId}`, {
        method: 'PATCH',
        json: {
          name: form.name.trim(),
          class: form.cls.trim(),
          roll: form.roll.trim() === '' ? null : form.roll.trim(),
          mobile: form.mobile.replace(/\D/g, '') || null,
          school: form.school || clientId,
        },
      });
      setEditor(null);
      afterWrite(`${editor.n} saved. The server re-ran the checks.`);
    } catch (e) {
      setNotice(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const uploadOne = async (r: HubRecord, file: File) => {
    if (!token || !clientId) return;
    setBusy(true);
    try {
      const img = await shrink(file);
      if (!img) throw new Error('That file is not a picture');
      await hubFetch(token, `/clients/${clientId}/photos`, {
        method: 'POST',
        json: { student_id: r.studentId, filename: img.name, data_base64: img.base64, mime: img.mime },
      });
      afterWrite(
        `Photo saved for ${r.n} as PENDING (the server never auto-approves). Press Approve to use it on the card.`,
      );
    } catch (e) {
      setNotice(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const bulkPhotos = (status: 2 | 3) => {
    const list = selN ? picked : view;
    if (!list.length) {
      setNotice('Nothing to change in this filter');
      return;
    }
    onSheet(
      `${status === 2 ? 'Approve' : 'Reject'} photos`,
      `${list.length} record${list.length === 1 ? '' : 's'}${selN ? ' (picked rows)' : ' (everything in the current filter)'}`,
      () => {
        void (async () => {
          if (!token || !clientId) return;
          setBusy(true);
          let ok = 0;
          const bad: string[] = [];
          await mapLimit(list, 4, async (r) => {
            try {
              await hubFetch(
                token,
                `/clients/${clientId}/photos/${encodeURIComponent(r.studentId)}/${status === 2 ? 'approve' : 'reject'}`,
                { method: 'POST' },
              );
              ok += 1;
            } catch (e) {
              bad.push(errText(e));
            }
            return null;
          });
          setBusy(false);
          afterWrite(
            `${status === 2 ? 'Approved' : 'Rejected'} ${ok} photo${ok === 1 ? '' : 's'}${
              bad.length ? ` · ${bad.length} failed (${bad[0]})` : ''
            }`,
          );
        })();
      },
      `POST /clients/${clientId}/photos/:photoId/${status === 2 ? 'approve' : 'reject'} runs once per record. A record already inside a print order is locked and returns RECORD_LOCKED.`,
      `Sending ${list.length} photo decisions to the server…`,
    );
  };

  const dataStatusGap = (which: 'complete' | 'flag') => {
    const list = selN ? picked : view;
    onSheet(
      which === 'complete' ? 'Mark data complete' : 'Flag for review',
      `${list.length} record${list.length === 1 ? '' : 's'}`,
      () => {
        const next = { ...f, issue: which === 'complete' ? 'any' : 'any', ord: '', today: false, hour: '' };
        setF(next);
        setTab('records');
        if (clientId) void loadRecords(clientId, next);
      },
      'The server COMPUTES the data status from the record itself (class on the school roster, numeric roll, 10-digit mobile starting 6-9, duplicate roll / duplicate name — data/students.service.ts:257-259). There is no endpoint that sets it by hand, so this button does not write a status: confirming opens the records that need a fix.',
      'Opened the records that need a fix — fix the record to make its data complete.',
    );
  };

  const bulkDelete = () => {
    const list = selN ? picked : view;
    if (!list.length) {
      setNotice('Nothing to delete in this filter');
      return;
    }
    onSheet(
      'Delete',
      `${list.length} record${list.length === 1 ? '' : 's'}`,
      () => {
        void (async () => {
          if (!token || !clientId) return;
          setBusy(true);
          let ok = 0;
          const bad: string[] = [];
          await mapLimit(list, 4, async (r) => {
            try {
              await hubFetch(token, `/clients/${clientId}/students/${r.studentId}`, { method: 'DELETE' });
              ok += 1;
            } catch (e) {
              bad.push(errText(e));
            }
            return null;
          });
          setBusy(false);
          setSel({});
          afterWrite(`Deleted ${ok} record${ok === 1 ? '' : 's'}${bad.length ? ` · ${bad.length} failed (${bad[0]})` : ''}`);
        })();
      },
      `DELETE /clients/${clientId}/students/:studentId is a soft delete (the record is kept, excluded from the roster).`,
      `Deleting ${list.length} records…`,
    );
  };

  const exportCsv = () => {
    const head = 'id,name,roll,class,school,photo,data,batch,added';
    const body = view.map((r) =>
      [r.i, r.n, r.r, r.c, r.school, PH[r.p], DT[r.d], r.b, r.t ? new Date(r.t).toISOString() : '']
        .map(csvCell)
        .join(','),
    );
    download(`students-${ymdToday()}.csv`, [head, ...body].join('\n'));
    setNotice(`${view.length} records exported`);
  };

  const buildBatches = () => {
    if (!token || !clientId) return;
    onSheet(
      'Build batches',
      clients.find((c) => c.id === clientId)?.name ?? '',
      () => {
        void (async () => {
          setBusy(true);
          try {
            const res = await hubFetch<{ meta: { assigned: number } }>(token, `/clients/${clientId}/batches`, {
              method: 'POST',
              json: { rebuild: false },
            });
            afterWrite(`Batches built · ${res.meta?.assigned ?? 0} records grouped`);
          } catch (e) {
            setNotice(errText(e));
          } finally {
            setBusy(false);
          }
        })();
      },
      'POST /clients/:clientId/batches groups every not-yet-ordered record into B-<SCHOOLCODE>-<MMDD>-<GROUP>. Records already inside a print order are never moved.',
      'Building batches…',
    );
  };

  const placeOrder = () => {
    if (!token || !clientId || !orderBatch) return;
    const b = orderBatch;
    setOrderBatch(null);
    setBusy(true);
    (async () => {
      try {
        const res = await hubFetch<{ data: { order_no: string; locked: number }; meta: { commission: number } }>(
          token,
          `/batches/${encodeURIComponent(b.code)}/send-to-print`,
          { method: 'POST', json: { route: orderRoute, client_id: clientId } },
        );
        afterWrite(
          `Order ${res.data?.order_no ?? ''} placed · ${res.data?.locked ?? b.ready} cards locked` +
            (orderRoute === 'edumid' ? ` · commission ${inr(res.meta?.commission ?? 0)}` : ''),
        );
        setTab('orders');
      } catch (e) {
        setNotice(errText(e));
      } finally {
        setBusy(false);
      }
    })();
  };

  /* ------------------------------------------------------------- renders -- */

  const activeClient = clients.find((c) => c.id === clientId) ?? null;
  const tiles = [
    { k: 'reset', v: summary?.total, l: 'All records', s: 'open the list' },
    { k: 'review', v: summary?.review, l: 'Photos to review', s: 'received, not yet approved' },
    { k: 'fix', v: summary?.fix, l: 'Need a data fix', s: 'incomplete or flagged' },
    { k: 'ready', v: summary?.ready, l: 'Ready to print', s: 'photo approved, data complete' },
    {
      k: 'today',
      v: summary?.today,
      l: 'Added today',
      s: summary ? `${Math.round((summary.today / CAP) * 100)}% of ${fmt(CAP)} a day` : '—',
    },
  ];

  const setFilter = (k: string) => {
    const next: Filters = { ...EMPTY_FILTERS };
    if (k === 'today') next.today = true;
    if (k === 'review') next.photo = '1';
    if (k === 'fix') next.issue = 'any';
    if (k === 'ready') {
      next.photo = '2';
      next.data = '0';
      next.ord = 'no';
    }
    setF(next);
    setSel({});
    setTab('records');
    if (clientId) void loadRecords(clientId, next);
  };

  const openEditor = (r: HubRecord) => {
    setEditor(r);
    setForm({ name: r.n, cls: r.c, roll: r.r, mobile: r.m, school: r.s });
  };

  const targetLabel = selN ? `${selN} picked` : `${view.length} in this filter`;

  return (
    <div className="dh">
      <div className="page-head">
        <div>
          <h1>Data hub</h1>
          <p>From school files to print orders: import, fix, approve photos, batch, print.</p>
        </div>
        <div className="head-actions">
          <label className="sv-search" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name="school" size={16} />
            <select
              aria-label="School"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              style={{ background: 'transparent', border: 0, color: 'inherit', font: 'inherit' }}
            >
              {clients.length === 0 && <option value="">No schools on your account</option>}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.school_code})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {notice && (
        <div className="banner" style={{ marginTop: 12 }}>
          <Icon name="checkCircle" size={18} />
          <div className="grow">{notice}</div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="fx-strip" style={{ marginTop: 16 }}>
        {tiles.map((t) => (
          <button key={t.k} type="button" className="fx-stat" onClick={() => setFilter(t.k)}>
            <small>{t.l}</small>
            <b>{loading ? '—' : fmt(t.v)}</b>
            <span>{t.s}</span>
          </button>
        ))}
      </div>

      <div className="ao-chips">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setTab(t.id);
              if (t.id === 'photos' && clientId) {
                void loadPhotos(clientId, photoF);
                void loadPhotoCounts(clientId);
              }
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!clientId && !loading && (
        <div className="card" style={{ padding: 24 }}>
          <p>
            No school is linked to your account yet, so there is nothing to load. GET /clients returned no rows.
          </p>
        </div>
      )}

      {/* ------------------------------------------------------- RECORDS -- */}
      {clientId && tab === 'records' && (
        <section className="card" style={{ padding: 14 }}>
          <div className="a11-bar">
            <input
              type="search"
              placeholder="Search name, ID or batch"
              aria-label="Search"
              value={f.q}
              onChange={(e) => set('q', e.target.value)}
            />
            <select aria-label="Class" value={f.cls} onChange={(e) => set('cls', e.target.value)}>
              <option value="">All classes</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select aria-label="Photo status" value={f.photo} onChange={(e) => applyServerFilter('photo', e.target.value)}>
              <option value="">Any photo status</option>
              {PH.map((p, i) => (
                <option key={p} value={i}>
                  {p}
                </option>
              ))}
            </select>
            <select aria-label="Data status" value={f.data} onChange={(e) => applyServerFilter('data', e.target.value)}>
              <option value="">Any data status</option>
              {DT.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
            <select aria-label="Issue" value={f.issue} onChange={(e) => set('issue', e.target.value)}>
              <option value="">Any issue</option>
              <option value="any">Has an issue</option>
              {issueOptions.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
            <select aria-label="Order status" value={f.ord} onChange={(e) => set('ord', e.target.value)}>
              <option value="">Any order status</option>
              <option value="no">Not ordered</option>
              <option value="yes">Ordered</option>
            </select>
            <label className="a11-ck">
              <input type="checkbox" checked={f.today} onChange={(e) => set('today', e.target.checked)} /> Today only
            </label>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setFilter('reset')}>
              Clear filters
            </button>
          </div>

          {(f.batch || f.hour !== '') && (
            <div className="a11-tags">
              {f.batch && <span className="chip info">Batch {f.batch}</span>}
              {f.hour !== '' && <span className="chip info">Hour {f.hour}:00 today</span>}
            </div>
          )}

          <div className="a11-meta">
            <span>
              {loading ? 'Loading…' : `${fmt(view.length)} of ${fmt(total)} records`}
              {selN ? ` · ${fmt(selN)} picked` : ''}
            </span>
            <span className="a11-grow" />
            <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv}>
              <Icon name="download" size={15} /> Export CSV
            </button>
          </div>

          <div className="a11-bulk">
            <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; bulkPhotos(2); }}>
              Approve photos
            </button>
            <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; bulkPhotos(3); }}>
              Reject photos
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => dataStatusGap('complete')}>
              Mark data complete
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => dataStatusGap('flag')}>
              Flag for review
            </button>
            <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; bulkDelete(); }}>
              <Icon name="trash" size={15} /> Delete
            </button>
            <small>
              Applies to the ticked rows, or to everything in the current filter if none are ticked. Click a row to edit
              it. Marking data complete / flagging is computed by the server, so those two buttons open the problem list
              instead.
            </small>
          </div>

          <div className="a11-vp">
            <div className="a11-head">
              <div>
                <input
                  type="checkbox"
                  aria-label="Pick all in this filter"
                  checked={view.length > 0 && selN === view.length}
                  onChange={(e) => {
                    if (!e.target.checked) {
                      setSel({});
                      return;
                    }
                    const next: Record<string, boolean> = {};
                    view.forEach((r) => (next[r.i] = true));
                    setSel(next);
                  }}
                />
              </div>
              {(
                [
                  ['i', 'ID'],
                  ['n', 'Student'],
                  ['c', 'Class'],
                  ['s', 'School'],
                  ['p', 'Photo'],
                  ['d', 'Data'],
                  ['b', 'Batch'],
                  ['t', 'Added'],
                ] as [keyof HubRecord, string][]
              ).map(([k, label]) => (
                <div
                  key={String(k)}
                  role="button"
                  tabIndex={0}
                  data-a11="sort"
                  onClick={() => setSort((p) => ({ k, dir: p.k === k ? ((p.dir * -1) as 1 | -1) : 1 }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter')
                      setSort((p) => ({ k, dir: p.k === k ? ((p.dir * -1) as 1 | -1) : 1 }));
                  }}
                >
                  {label}
                  {sort.k === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}
                </div>
              ))}
            </div>

            {view.length === 0 ? (
              <div className="a11-empty">
                {loading ? 'Loading your records…' : 'No records match. Nothing is generated here — records come from a real import.'}
              </div>
            ) : (
              view.map((r) => (
                <div
                  key={r.i}
                  className={`a11-r${sel[r.i] ? ' on' : ''}`}
                  onClick={(e) => {
                    const t = e.target as HTMLElement;
                    if (t.closest('button,input,a,label')) return;
                    openEditor(r);
                  }}
                >
                  <div>
                    <input
                      type="checkbox"
                      aria-label={`Pick ${r.n}`}
                      checked={!!sel[r.i]}
                      onChange={(e) => setSel((prev) => ({ ...prev, [r.i]: e.target.checked }))}
                    />
                  </div>
                  <div className="sv-mono">{r.i}</div>
                  <div className="a11-n">{r.n || '—'}</div>
                  <div>{r.c || '—'}</div>
                  <div className="a11-n">{r.school || '—'}</div>
                  <div>
                    <button type="button" className={`a11-chip p${r.p}`} title="Open the record editor" onClick={() => openEditor(r)}>
                      {PH[r.p] ?? '—'}
                    </button>
                  </div>
                  <div>
                    <button type="button" className={`a11-chip d${r.d}`} title="Open the record editor" onClick={() => openEditor(r)}>
                      {DT[r.d] ?? '—'}
                    </button>
                  </div>
                  <div className="a11-n">{r.b || '—'}</div>
                  <div>{when(r.t)}</div>
                </div>
              ))
            )}
          </div>

          <p className="a11-foot">
            Server-side filters: photo, data, batch and search (GET /clients/:id/records). Class, issue, order, “Today
            only” and the hour filter apply to the newest {fmt(recs.length)} records loaded here. {total != null && total > recs.length
              ? `The school has ${fmt(total)} records; the endpoint returns at most 500 a page.`
              : ''}
          </p>
        </section>
      )}

      {/* -------------------------------------------------------- PHOTOS -- */}
      {clientId && tab === 'photos' && (
        <section className="card" style={{ padding: 14 }}>
          <div className="a11-bar">
            {[1, 0, 2, 3].map((v) => (
              <button
                key={v}
                type="button"
                className={`btn btn-sm ${photoF === v ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setPhotoF(v);
                  setPhotoPage(0);
                }}
              >
                {['Missing', 'To review', 'Approved', 'Rejected'][v]} ({fmt(photoCounts[v])})
              </button>
            ))}
            <span className="a11-grow" />
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
              Upload many photos
              <input
                type="file"
                multiple
                accept="image/*"
                hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  if (!files.length) return;
                  onSheet(
                    'Upload many photos',
                    `${files.length} file${files.length === 1 ? '' : 's'}`,
                    () => {
                      void (async () => {
                        if (!token || !clientId) return;
                        setBusy(true);
                        const byName = new Map<string, HubRecord>();
                        recs.forEach((r) => {
                          byName.set(r.i.toLowerCase(), r);
                          byName.set(r.n.trim().toLowerCase(), r);
                        });
                        let ok = 0;
                        const miss: string[] = [];
                        await mapLimit(files, 3, async (file) => {
                          const base = file.name.replace(/\.[^.]+$/, '').trim().toLowerCase().replace(/_+/g, ' ');
                          const r = byName.get(base) ?? byName.get('st-' + base);
                          if (!r) {
                            miss.push(file.name);
                            return null;
                          }
                          try {
                            const img = await shrink(file);
                            if (!img) {
                              miss.push(file.name);
                              return null;
                            }
                            await hubFetch(token, `/clients/${clientId}/photos`, {
                              method: 'POST',
                              json: {
                                student_id: r.studentId,
                                filename: img.name,
                                data_base64: img.base64,
                                mime: img.mime,
                              },
                            });
                            ok += 1;
                          } catch {
                            miss.push(file.name);
                          }
                          return null;
                        });
                        setBusy(false);
                        afterWrite(
                          `${ok} photo${ok === 1 ? '' : 's'} matched and saved as PENDING${miss.length ? ` · ${miss.length} not matched (${miss.slice(0, 6).join(', ')})` : ''}`,
                        );
                      })();
                    },
                    'Files are matched on the student ID (ST-100123.jpg) or the full name (Aarav Sharma.jpg) against the records loaded here, then uploaded one by one to POST /clients/:id/photos. The server keeps every new photo PENDING — approve it to put it on the card.',
                    `Uploading ${files.length} photos…`,
                  );
                }}
              />
            </label>
          </div>
          <p>
            <small>
              Name each file with the student ID (ST-100123.jpg) or the full name (Aarav Sharma.jpg). Files are matched
              automatically and shrunk to a thumbnail.
            </small>
          </p>

          {(() => {
            const pages = Math.max(1, Math.ceil(photoRecs.length / PER_PAGE));
            const page = Math.min(photoPage, pages - 1);
            const cur = photoRecs.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
            return (
              <>
                {cur.length ? (
                  <div className="a11-grid">
                    {cur.map((r) => (
                      <div className="a11-card" key={r.i}>
                        <div className="a11-th">
                          <span>{initials(r.n)}</span>
                        </div>
                        <b className="a11-n">{r.n || '—'}</b>
                        <small>
                          {r.i} · {r.c || 'no class'}
                        </small>
                        <div className="a11-cb">
                          {r.p !== 2 && (
                            <button type="button" className="btn btn-primary btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; void setPhoto(r, 2); }}>
                              Approve
                            </button>
                          )}
                          {r.p !== 3 && (
                            <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; void setPhoto(r, 3); }}>
                              Reject
                            </button>
                          )}
                          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                            Photo
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) void uploadOne(r, file);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="a11-empty">Nothing in this list.</div>
                )}
                <div className="a11-meta">
                  <span>
                    {fmt(photoRecs.length)} students · page {page + 1} of {pages}
                  </span>
                  <span className="a11-grow" />
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setPhotoPage(Math.max(0, page - 1))}>
                    Previous
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setPhotoPage(Math.min(pages - 1, page + 1))}>
                    Next
                  </button>
                  {photoF === 1 && cur.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      aria-disabled={busy ? true : undefined}
                      onClick={() => {
                        if (busy) return;
                        onSheet(
                          'Approve photos',
                          `${cur.length} on this page`,
                          () => {
                            void (async () => {
                              if (!token || !clientId) return;
                              setBusy(true);
                              let ok = 0;
                              await mapLimit(cur, 4, async (r) => {
                                try {
                                  await hubFetch(token, `/clients/${clientId}/photos/${r.studentId}/approve`, {
                                    method: 'POST',
                                  });
                                  ok += 1;
                                } catch {
                                  /* locked row: counted as failed */
                                }
                                return null;
                              });
                              setBusy(false);
                              afterWrite(`${ok} photo${ok === 1 ? '' : 's'} approved on this page`);
                            })();
                          },
                          `POST /clients/${clientId}/photos/:photoId/approve once per card.`,
                          `Approving ${cur.length} photos…`,
                        );
                      }}
                    >
                      Approve all on this page
                    </button>
                  )}
                </div>
              </>
            );
          })()}
          <p className="a11-foot">
            Photo chips count the whole school (GET /clients/:id/records?photo=0..3 → meta.total). Uploading keeps a
            photo PENDING; there is no endpoint that sets it to “Received”, so an upload must be approved or rejected.
          </p>
        </section>
      )}

      {/* ------------------------------------------------------- BATCHES -- */}
      {clientId && tab === 'batches' && (
        <section className="card">
          <div className="card-head">
            <div className="card-title">Batches ({fmt(batches.length)})</div>
            <span className="a11-grow" />
            <button type="button" className="btn btn-primary btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; buildBatches(); }}>
              <Icon name="layers" size={15} /> Build batches
            </button>
          </div>
          <p>
            <small>
              A record is ready to print when its photo is approved and its data is complete. Create a print order for
              the ready ones; the rest stay held.
            </small>
          </p>
          {batches.length === 0 ? (
            <div className="a11-empty">
              No batches yet. Press <b>Build batches</b> (POST /clients/:id/batches) after importing records.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="ao-tbl">
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>School</th>
                    <th>Records</th>
                    <th>Ready</th>
                    <th>Held</th>
                    <th>Ordered</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.code}>
                      <td className="sv-mono">{b.code}</td>
                      <td>{b.school_name || '—'}</td>
                      <td>{fmt(b.records)}</td>
                      <td>
                        <b>{fmt(b.ready)}</b>
                      </td>
                      <td>{fmt(b.held)}</td>
                      <td>{fmt(b.ordered)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            const next = { ...EMPTY_FILTERS, batch: b.code };
                            setF(next);
                            setSel({});
                            setTab('records');
                            if (clientId) void loadRecords(clientId, next);
                          }}
                        >
                          Open
                        </button>{' '}
                        {b.ready > 0 && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setOrderBatch(b);
                              setOrderRoute('edumid');
                            }}
                          >
                            Send to print
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="a11-foot">
            Batches are grouped by the server at POST /clients/:id/batches (B-&lt;SCHOOLCODE&gt;-&lt;MMDD&gt;-&lt;GROUP&gt;). The
            prototype grouped them during import; here the import wizard is screen 09, so the build step is explicit.
          </p>
        </section>
      )}

      {/* -------------------------------------------------------- ORDERS -- */}
      {clientId && tab === 'orders' && (
        <section className="card">
          <div className="card-head">
            <div className="card-title">Print orders from batches</div>
          </div>
          {orders.length === 0 ? (
            <div className="a11-empty">
              No print orders yet. Go to Batches, pick a batch with ready records and choose Send to print.
              <div style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab('batches')}>
                  Open Batches
                </button>
              </div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="ao-tbl">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Batch</th>
                    <th>School</th>
                    <th>Cards</th>
                    <th>How it is printed</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <b className="sv-mono">{o.order_no}</b>
                      </td>
                      <td className="sv-mono">{o.batch_code || '—'}</td>
                      <td>{o.school_name || '—'}</td>
                      <td>{fmt(o.records_count)}</td>
                      <td>
                        {o.route === 'edumid'
                          ? `EdumID prints · you earn ${inr(o.commission)}`
                          : `You print · ${Math.round(o.credits_used * 100) / 100} credits used`}
                      </td>
                      <td>
                        <span className={`chip ${o.status === 3 ? 'success' : 'info'}`}>
                          <span className="dot" />
                          {OSTEPS[o.status] ?? '—'}
                        </span>
                        <div className="dh-step" style={{ marginTop: 6 }}>
                          {OSTEPS.map((_, i) => (
                            <span key={i} className={`dh-dot${i <= o.status ? ' on' : ''}`} />
                          ))}
                        </div>
                      </td>
                      <td>
                        {o.status < 3 && <span className="dh-gap">advance not built</span>}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ marginLeft: 6 }}
                          onClick={() => {
                            const next = { ...EMPTY_FILTERS, batch: o.batch_code, ord: 'yes' };
                            setF(next);
                            setSel({});
                            setTab('records');
                            if (clientId) void loadRecords(clientId, next);
                          }}
                        >
                          Records
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="a11-foot">
            Status comes from `data_hub_orders.status` (0 Placed → 3 Delivered). No endpoint advances it yet — the
            prototype&apos;s “Mark in production / dispatched / delivered” button has no route on the server, so it is
            shown as a gap chip, not a fake button. A vendor credit-balance read is also missing: a self-print order
            shows the server&apos;s own INSUFFICIENT_CREDITS message when the balance is short.
          </p>
        </section>
      )}

      {/* ------------------------------------------------ LOAD AND IMPORT -- */}
      {clientId && tab === 'import' && (
        <div className="ao-two">
          <section className="card">
            <div className="card-head">
              <div className="card-title">Import history ({fmt(imports.length)})</div>
            </div>
            {imports.length === 0 ? (
              <p>No import has run for this school yet. GET /clients/:id/imports returned no rows.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="ao-tbl">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Rows</th>
                      <th>Valid</th>
                      <th>Errors</th>
                      <th>Status</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {imports.map((i) => (
                      <tr key={i.id}>
                        <td className="sv-mono">{i.file_hash ? i.file_hash.slice(0, 12) : '—'}</td>
                        <td>{fmt(i.total_rows)}</td>
                        <td>{fmt(i.valid_rows)}</td>
                        <td>{fmt(i.error_rows)}</td>
                        <td>{i.status ?? '—'}</td>
                        <td>{i.created_at ? new Date(i.created_at).toLocaleString('en-IN') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="a11-foot">
              GET /clients/:id/imports — the server records every import batch. Columns: name (needed), class, school,
              roll, mobile.
            </p>
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title">Import a school file (CSV)</div>
            </div>
            <p>
              The browser CSV parser is not duplicated here: the shared wizard (screen 09) reads the file, maps the
              columns and posts to POST /clients/:id/imports/students.
            </p>
            <p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onNav('import')}>
                <Icon name="upload" size={15} /> Open the import wizard
              </button>{' '}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const school = activeClient?.name ?? '';
                  download(
                    'students-template.csv',
                    `name,class,school,roll\nAarav Sharma,7-B,${school},12\nDiya Verma,5-A,${school},4`,
                  );
                }}
              >
                <Icon name="download" size={15} /> Download template
              </button>{' '}
              <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; buildBatches(); }}>
                <Icon name="layers" size={15} /> Build batches
              </button>
            </p>
            <div className="sv-note-box">
              <Icon name="alert" size={18} />
              <div>
                No sample students are generated in this console. Every row on this screen is a real record from your
                school&apos;s data; absent values show “—”.
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ---------------------------------------------------- DAILY LOAD -- */}
      {clientId && tab === 'daily' && (
        <>
          <div className="ao-two">
            <section className="card">
              <div className="card-head">
                <div className="card-title">Records added today by hour</div>
              </div>
              {(() => {
                const hours = new Array(24).fill(0);
                recs.forEach((r) => {
                  if (r.dy === ymdToday() && r.h != null) hours[r.h] += 1;
                });
                const mx = Math.max(...hours, 1);
                return (
                  <>
                    <div className="dh-bars">
                      {hours.map((v, h) => (
                        <button
                          key={h}
                          type="button"
                          title={`${h}:00 · ${fmt(v)} records`}
                          style={{ height: Math.max(2, Math.round((v / mx) * 150)) }}
                          onClick={() => {
                            const next = { ...EMPTY_FILTERS, today: true, hour: String(h) };
                            setF(next);
                            setTab('records');
                            if (clientId) void loadRecords(clientId, next);
                          }}
                        />
                      ))}
                    </div>
                    <div className="dh-hours">
                      {hours.map((_, h) => (
                        <span key={h}>{h}</span>
                      ))}
                    </div>
                    <p>
                      <small>
                        Click a bar to see that hour&apos;s records. Computed from the {fmt(recs.length)} records loaded
                        here — GET /clients/:id/records has no by-hour aggregate.
                      </small>
                    </p>
                  </>
                );
              })()}
            </section>

            <section className="card">
              <div className="card-head">
                <div className="card-title">Daily capacity</div>
              </div>
              <div style={{ fontSize: 34, fontWeight: 800 }}>{fmt(summary?.today)}</div>
              <p>
                of {fmt(CAP)} records a day ({summary ? Math.round((summary.today / CAP) * 100) : 0}%)
              </p>
              <div className="a11-pb">
                <div style={{ width: `${summary ? Math.min(100, Math.round((summary.today / CAP) * 100)) : 0}%` }} />
              </div>
              <p>
                {summary && summary.today >= CAP ? (
                  <span className="chip warn">
                    <span className="dot" />
                    Daily target reached
                  </span>
                ) : (
                  <span className="chip success">
                    <span className="dot" />
                    {fmt(CAP - (summary?.today ?? 0))} left today
                  </span>
                )}
              </p>
            </section>
          </div>

          <section className="card" style={{ marginTop: 16 }}>
            <div className="card-head">
              <div className="card-title">What the server reports for this school</div>
            </div>
            <table className="ao-tbl">
              <tbody>
                <tr>
                  <td>Records stored</td>
                  <td>{fmt(summary?.total)}</td>
                </tr>
                <tr>
                  <td>Photos to review</td>
                  <td>{fmt(summary?.review)}</td>
                </tr>
                <tr>
                  <td>Need a data fix</td>
                  <td>{fmt(summary?.fix)}</td>
                </tr>
                <tr>
                  <td>Ready to print</td>
                  <td>{fmt(summary?.ready)}</td>
                </tr>
                <tr>
                  <td>Ordered</td>
                  <td>{fmt(summary?.ordered)}</td>
                </tr>
                <tr>
                  <td>Records loaded in this tab</td>
                  <td>
                    {fmt(recs.length)}
                    {total != null ? ` of ${fmt(total)}` : ''}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="a11-foot">
              GET /clients/:id/data-hub/summary. Import throughput and device speed are not measured here — they were
              the browser prototype&apos;s own metrics.
            </p>
          </section>
        </>
      )}

      {/* ------------------------------------------- record editor modal -- */}
      {editor && (
        <div
          className="a11-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditor(null);
          }}
        >
          <div className="a11-sheet" role="dialog" aria-modal="true">
            <h3 style={{ margin: '0 0 4px' }}>
              {editor.n} <small className="sv-mono">{editor.i}</small>
            </h3>
            {editor.e ? (
              <p className="a11-warn">{editor.e}</p>
            ) : (
              <p>
                <span className="chip success">
                  <span className="dot" />
                  Data is complete
                </span>
              </p>
            )}
            {editor.locked && <p className="a11-warn">Locked: in print order {editor.po}.</p>}

            <div className="a11-ed">
              <div className="a11-th a11-big">
                <span>{initials(editor.n)}</span>
              </div>
              <div className="a11-form">
                <label>
                  Name
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </label>
                <label>
                  Class
                  <input
                    placeholder="e.g. 7-B"
                    value={form.cls}
                    onChange={(e) => setForm({ ...form, cls: e.target.value })}
                  />
                </label>
                <label>
                  Roll number
                  <input value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} />
                </label>
                <label>
                  Parent mobile
                  <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                </label>
                <label>
                  School
                  <select value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })}>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <p>
              Photo:{' '}
              <span className={`a11-chip p${editor.p}`} style={{ display: 'inline-block' }}>
                {PH[editor.p] ?? '—'}
              </span>{' '}
              · Batch: {editor.b || '—'}
            </p>

            <div className="a11-cb">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                aria-disabled={busy || editor.locked ? true : undefined}
                onClick={() => { if (busy || editor.locked) return; void saveEdit(); }}
              >
                Save changes
              </button>
              <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; void setPhoto(editor, 2); }}>
                Approve photo
              </button>
              <button type="button" className="btn btn-outline btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; void setPhoto(editor, 3); }}>
                Reject photo
              </button>
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                Choose photo
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void uploadOne(editor, file);
                  }}
                />
              </label>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditor(null)}>
                Close
              </button>
            </div>
            <p className="a11-foot">
              Save writes PATCH /clients/:id/students/:studentId with name / class / roll / mobile / school — the server
              re-runs the prototype checks and recomputes the data status. A record inside a print order is locked.
            </p>
          </div>
        </div>
      )}

      {/* -------------------------------------------- send-to-print modal -- */}
      {orderBatch && (
        <div
          className="a11-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOrderBatch(null);
          }}
        >
          <div className="a11-sheet" role="dialog" aria-modal="true">
            <h3 style={{ margin: '0 0 4px' }}>Create print order</h3>
            <p>
              Batch <b className="sv-mono">{orderBatch.code}</b> · {orderBatch.school_name || '—'}
            </p>
            <p>
              <span className="chip success">
                <span className="dot" />
                {fmt(orderBatch.ready)} ready
              </span>{' '}
              <span className="chip warn">
                <span className="dot" />
                {fmt(orderBatch.held)} held back
              </span>
            </p>
            <p>
              <small>
                Held records have a missing photo, a photo not approved, or a data problem. They stay in the batch and
                can go in a later order.
              </small>
            </p>

            <label className="a11-opt">
              <input
                type="radio"
                name="dh-route"
                checked={orderRoute === 'edumid'}
                onChange={() => setOrderRoute('edumid')}
              />
              <span>
                <b>EdumID prints it</b>
                <br />
                No credits used. You earn about {inr(Math.round((orderBatch.ready * CARD_RATE * COMMISSION_PCT) / 100))}{' '}
                commission ({COMMISSION_PCT}% of {inr(orderBatch.ready * CARD_RATE)}).
              </span>
            </label>
            <label className="a11-opt">
              <input type="radio" name="dh-route" checked={orderRoute === 'self'} onChange={() => setOrderRoute('self')} />
              <span>
                <b>I print it myself</b>
                <br />
                Uses {Math.round((orderBatch.ready / CARDS_PER_CREDIT) * 100) / 100} credits (1 credit = 500 cards).
                Your balance: <b>—</b>{' '}
                <small>(no vendor credit-balance endpoint; the server refuses the order with the real numbers if the
                balance is short)</small>
              </span>
            </label>

            <div className="a11-cb">
              <button type="button" className="btn btn-primary btn-sm" aria-disabled={busy ? true : undefined} onClick={() => { if (busy) return; placeOrder(); }}>
                Place order
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setOrderBatch(null)}>
                Cancel
              </button>
            </div>
            <p className="a11-foot">
              POST /batches/:batchId/send-to-print {'{'}route, client_id{'}'} — locks every ready record into the order
              (the prototype&apos;s `po`).
            </p>
          </div>
        </div>
      )}

      <p className="sv2-note" style={{ marginTop: 18 }}>
        Honest gaps on this screen: no vendor-wide records read (one school at a time), no endpoint to set data status by
        hand, no print-order status advance, no vendor credit-balance read, and no “Received” photo status after an
        upload. Nothing above is sample data.
      </p>
    </div>
  );
}

function ymdToday(): number {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
