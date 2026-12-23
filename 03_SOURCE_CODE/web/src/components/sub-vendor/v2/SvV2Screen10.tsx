'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { unzipSync } from 'fflate';
import Icon from '@/components/Icon';
import { api, vendorApi, subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen 10 in the task / screen **11** in the prototype
 * nav: "AI Photo Studio".
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'photostudio', label: 'AI Photo Studio', icon: 'camera' }`
 *   (:2510) · body = the embedded `SV_PROTO["Vendor-PhotoStudio"]` document
 *   (rendered by `SV_protoHost('Vendor-PhotoStudio')`, :5502).
 *   The body, in order:
 *     header   back-to-project · "<school> · <project>" · h1 "AI Photo Studio"
 *              · "Upload ZIP or folder" (b2) · "Apply N approved photos" (b1)
 *     batch    card: "Batch · N photos" + "runs in the background" + a 5-part
 *              progress strip + Success / Processing / Needs review / Failed /
 *              Queued tiles
 *     tabs     All · Needs review N · Failed N · Unmatched N  (segmented,
 *              white pill container, border #E5E7EF, active chip amber)
 *     grid     `.ph` cards 132px min, aspect 1/1, radius 14, chip tag bottom-left
 *     aside    card (max 460): student name + admission · class · roll + status
 *              chip · Original ("never changed") / Suggested crop 1:1 · amber
 *              "Two faces found. The AI never guesses…" · Background swatches ·
 *              Adjust crop / Replace photo / Reject / Approve · footer
 *              "Every decision is saved with who and when. Attempt N of 3."
 *
 * Tokens: the prototype's own block (#4F5BFF primary, #E5E7EF outline, radius
 * 12/14/20, chip pills) maps 1:1 to the console token set in m3_console.css
 * (--primary, --outline-variant, --surface-container, --success/-warn/-danger
 * containers). No new token file; no hard-coded hex for brand colour.
 *
 * API — every call is a real endpoint (grep of api.ts → backend controller):
 *   GET  /clients                                        subVendorApi.listClients   (api.ts:407)
 *   GET  /clients/:id/photos                             subVendorApi.listPhotos    (api.ts:428)
 *        returns per photo: id, original_url, processed_url, match_key, version,
 *        ai_status, review_status, ai_error, student_id, student_name,
 *        admission_no, matched (photos.service.ts list :71-108)
 *   POST /clients/:id/photos/:studentId/approve          subVendorApi.approvePhoto  (api.ts:586)
 *        → students.photo_status 2 + the attached asset's review_status
 *        (data-hub.controller.ts:71 · data-hub.service.ts setPhotoStatus :178)
 *   POST /clients/:id/photos/:studentId/reject           subVendorApi.rejectPhoto   (api.ts:598)
 *   PATCH /clients/:id/photos/:photoId/review            subVendorApi.reviewPhoto   (api.ts:615)
 *        body { decision:'approved'|'rejected'|'pending' } — the ASSET-level
 *        decision. Works for a matched AND an unmatched photo; the linked record
 *        follows only when s.photo_asset_id = pa.id
 *        (photos.controller.ts:34 · photos.service.ts setReview :137)
 *   PATCH /clients/:id/photos/:photoId/correct           subVendorApi.correctPhoto  (api.ts:611)
 *        body { data_base64, mime, kind:'crop'|'replace' } — bumps the asset
 *        version, keeps the original (C33), forces review_status='pending'
 *        (photos/photos.service.ts correct :162+)
 *   POST /clients/:id/photos  (upload, one per file)     subVendorApi.uploadPhoto   (api.ts:172)
 *        body { student_id, filename, data_base64, mime } — registers PENDING,
 *        never auto-approves (photos.service.ts register :29-60)
 *   POST /clients/:id/photos/bulk-match                  subVendorApi.bulkMatchPhotos (api.ts:297)
 *        → attaches ONLY approved assets by match_key = admission_no
 *          (photos.service.ts bulkMatch :206-227)
 *
 * ZIP: the prototype's "Upload ZIP or folder" is implemented with `fflate`
 * (8 kB core, `unzipSync`) — chosen over JSZip because it is ~6× smaller and
 * its ZIP read path is one function, so the folder picker needs no server
 * change (the backend's bulk route takes JSON items, not multipart).
 *
 * HONEST GAPS (named on screen, never faked):
 *   · `uploads/` is now served statically (main.ts:39-41 mounts the read-only
 *     directory at BOTH `/uploads` and `/api/v1/uploads`), so photoUrl() resolves
 *     a stored relative path. If the URL still returns no image the panel says so
 *     and prints the stored path — never a fake thumbnail, never a broken <img>.
 *   · an unmatched photo has no student record: Approve/Reject save the decision
 *     on the ASSET (PATCH …/review). The student record only follows
 *     "Apply approved photos" (bulk-match attaches approved assets by admission
 *     number).
 *   · the AI itself is a background worker; this screen shows its state machine
 *     (queued/processing/processed/failed/needs_review) and the honest counts.
 *   · crop is a real server-side re-frame (centre 1:1 with the chosen
 *     background), not the prototype's face-picker — face coordinates are not
 *     stored by any endpoint, so the panel says exactly that.
 */

const API = '/api/v1';
const BG_COLORS = [
  { id: 'white', label: 'White', css: '#FFFFFF' },
  { id: 'blue', label: 'Light blue', css: '#DCE8FF' },
  { id: 'green', label: 'Light green', css: '#E8F3EC' },
  { id: 'red', label: 'Light red', css: '#F3E8E8' },
];
const MAX_ATTEMPTS = 3; // prototype footer: "Attempt N of 3"
const PER_FILE_MAX = 8 * 1024 * 1024; // backend JSON body limit is 8mb

/**
 * The shell turns any `disabled` button into a "request to Main Vendor" sheet
 * (SvV2Shell.tsx:559-569, the prototype's fxlock engine) — that lock means a
 * PERMISSION block, not a data state. A photo button disabled because nothing is
 * approved yet is a data state, so it stays enabled with aria-disabled + a guard
 * and says exactly why it cannot run yet.
 */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

interface PhotoRow {
  id: string;
  source?: string | null;
  original_url?: string | null;
  processed_url?: string | null;
  match_key?: string | null;
  version?: number | string | null;
  ai_status?: string | null;
  review_status?: string | null;
  ai_error?: string | null;
  created_at?: string | null;
  student_id?: string | null;
  student_name?: string | null;
  admission_no?: string | null;
  student_photo_status?: number | string | null;
  matched?: boolean | null;
}

interface Client {
  id: string;
  name: string;
  school_code: string;
}

type Tab = 'all' | 'review' | 'failed' | 'unmatched';
const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'review', label: 'Needs review' },
  { id: 'failed', label: 'Failed' },
  { id: 'unmatched', label: 'Unmatched' },
];

/* ---------------------------------------------------------------- helpers -- */

function errText(e: unknown): string {
  if (e && typeof e === 'object' && 'code' in e && typeof (e as { code?: unknown }).code === 'string') {
    const m = (e as { message?: unknown }).message;
    return String((e as { code: string }).code) + (typeof m === 'string' && m ? ': ' + m : '');
  }
  return e instanceof Error ? e.message : 'Request failed';
}

function num(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  return Number(n).toLocaleString('en-IN');
}

function when(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** The stored path may be absolute (http) or relative ("uploads/x.jpg"). */
function photoUrl(v: string | null | undefined): string | null {
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^data:image\//i.test(v)) return v;
  return API + '/' + v.replace(/^\/+/, '');
}

type State = 'queued' | 'processing' | 'success' | 'needs_review' | 'failed' | 'processed' | 'approved' | 'rejected';

/** One honest state per photo, derived from ai_status + review_status. */
function stateOf(p: PhotoRow): State {
  const ai = String(p.ai_status ?? '').toLowerCase();
  const rv = String(p.review_status ?? '').toLowerCase();
  if (rv === 'approved') return 'approved';
  if (rv === 'rejected') return 'rejected';
  if (ai === 'failed') return 'failed';
  if (ai === 'queued') return 'queued';
  if (ai === 'processing') return 'processing';
  if (ai === 'needs_review') return 'needs_review';
  if (ai === 'success') return 'success';
  return 'processed';
}

const CHIP: Record<State, { cls: string; label: string }> = {
  approved: { cls: 'success', label: 'Approved' },
  success: { cls: 'success', label: 'Success' },
  rejected: { cls: 'danger', label: 'Rejected' },
  failed: { cls: 'danger', label: 'Failed' },
  needs_review: { cls: 'warn', label: 'Needs review' },
  processed: { cls: 'warn', label: 'Needs review' },
  processing: { cls: 'info', label: 'Processing' },
  queued: { cls: 'info', label: 'Queued' },
};

/** The prototype's amber note, verbatim: "Two faces found. The AI never guesses.
 *  Pick the right face, adjust the crop or upload a new photo." */
const NOTE_ACTION = 'Pick the right face, adjust the crop or upload a new photo.';
const NOTE_TAIL = 'The AI never guesses. ' + NOTE_ACTION;

/** The prototype's own tile chip carries the AI's REASON ("Two faces", "Poor crop",
 *  "Corrupt file", "Too dark", "No face"), never a generic word like "Failed".
 *  `ai_error` is the server's reason string, so it is shown verbatim (shortened on
 *  the tile, full text in the title); a photo with no reason keeps its state label —
 *  nothing is invented. */
function chipOf(p: PhotoRow): { cls: string; label: string; full: string } {
  const st = stateOf(p);
  const reason = String(p.ai_error ?? '').trim();
  if (reason) {
    const cls = st === 'failed' ? 'danger' : st === 'approved' || st === 'success' ? 'success' : 'warn';
    const label = reason.length > 18 ? reason.slice(0, 17).trimEnd() + '…' : reason;
    return { cls, label, full: reason };
  }
  const c = CHIP[st];
  return { cls: c.cls, label: c.label, full: c.label };
}

function inTab(p: PhotoRow, t: Tab): boolean {
  const st = stateOf(p);
  if (t === 'all') return true;
  if (t === 'review') return st === 'needs_review' || st === 'processed';
  if (t === 'failed') return st === 'failed';
  return !p.matched; // unmatched
}

/** Centre 1:1 crop of a picked image on a background, as a JPEG data URL. */
function cropToDataUrl(file: Blob, bg: string): Promise<{ base64: string; mime: string } | null> {
  return new Promise((resolve) => {
    const fr = new FileReader();
    fr.onerror = () => resolve(null);
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => resolve(null);
      im.onload = () => {
        const side = Math.min(im.width, im.height);
        const sx = (im.width - side) / 2;
        const sy = (im.height - side) / 2;
        const out = Math.min(side, 600);
        const c = document.createElement('canvas');
        c.width = out;
        c.height = out;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, out, out);
        ctx.drawImage(im, sx, sy, side, side, 0, 0, out, out);
        const url = c.toDataURL('image/jpeg', 0.82);
        resolve({ base64: url.split(',')[1] ?? '', mime: 'image/jpeg' });
      };
      im.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
}

function readBase64(file: Blob): Promise<string> {
  return new Promise((resolve) => {
    const fr = new FileReader();
    fr.onerror = () => resolve('');
    fr.onload = () => {
      const s = String(fr.result ?? '');
      resolve(s.includes(',') ? s.split(',')[1] ?? '' : '');
    };
    fr.readAsDataURL(file);
  });
}

function mimeOf(name: string): string {
  const e = name.toLowerCase().split('.').pop() ?? '';
  if (e === 'png') return 'image/png';
  if (e === 'webp') return 'image/webp';
  if (e === 'gif') return 'image/gif';
  if (e === 'pdf') return 'application/pdf';
  return 'image/jpeg';
}

const IMG_RE = /\.(jpe?g|png|webp)$/i;

/** Folder/ZIP file name → the admission-number match key the server uses. */
function matchKeyOf(fileName: string): string {
  const base = fileName.split('/').pop() ?? fileName;
  return base
    .replace(/\.[^.]+$/, '')
    .replace(/^(img|dsc|photo|image|pic|scan)[-_ ]?\d*[-_ ]?/i, '')
    .trim();
}

/* ---------------------------------------------------------------- screen -- */

export default function SvV2Screen10({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Prototype opens on the "Needs review" tab (its amber chip is the active one,
   *  `sub_vendor_console_v2.html` SV_PROTO["Vendor-PhotoStudio"]: the `#review`
   *  tab is the one rendered with the amber background). */
  const [tab, setTab] = useState<Tab>('review');
  const [selId, setSelId] = useState<string | null>(null);
  const [bg, setBg] = useState('white');
  /** The preview <img> failed to load (stored path not served) — says so, no fake tile. */
  const [imgFailed, setImgFailed] = useState(false);

  const zipRef = useRef<HTMLInputElement | null>(null);
  const replaceRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);
  busyRef.current = busy;

  const client = clients.find((c) => c.id === clientId) ?? null;

  /* ---------------------------------------------------------------- load -- */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Sign in again — no session token');
      setLoading(false);
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        if (!alive) return;
        const list = res.data ?? [];
        setClients(list);
        let pick = '';
        try {
          const mem = window.localStorage.getItem('sv_mem_photostudio_client');
          if (mem && list.some((c) => c.id === mem)) pick = mem;
        } catch {
          pick = '';
        }
        setClientId((cur) => cur || pick || list[0]?.id || '');
        if (!list.length) setLoading(false);
      } catch (e) {
        if (alive) {
          setError(errText(e));
          setLoading(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loadPhotos = useCallback(async (cid: string) => {
    const token = getToken();
    if (!token || !cid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.listPhotos(token, cid);
      const rows = (res.data ?? []) as unknown as PhotoRow[];
      setPhotos(rows);
      setSelId((cur) => (cur && rows.some((p) => p.id === cur) ? cur : rows[0]?.id ?? null));
    } catch (e) {
      setError(errText(e));
      setPhotos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!clientId) return;
    try {
      window.localStorage.setItem('sv_mem_photostudio_client', clientId);
    } catch {
      /* private mode */
    }
    void loadPhotos(clientId);
  }, [clientId, loadPhotos]);

  /** A different photo is selected — forget the previous preview failure. */
  useEffect(() => {
    setImgFailed(false);
  }, [selId]);

  const refresh = useCallback(async () => {
    if (clientId) await loadPhotos(clientId);
  }, [clientId, loadPhotos]);

  /* --------------------------------------------------------------- counts -- */
  const counts = useMemo(() => {
    const c = { total: 0, success: 0, processing: 0, review: 0, failed: 0, queued: 0, approved: 0, unmatched: 0 };
    photos.forEach((p) => {
      const st = stateOf(p);
      c.total += 1;
      if (st === 'approved' || st === 'success') c.success += 1;
      if (st === 'approved') c.approved += 1;
      if (st === 'processing') c.processing += 1;
      if (st === 'queued') c.queued += 1;
      if (st === 'failed') c.failed += 1;
      if (st === 'needs_review' || st === 'processed') c.review += 1;
      if (!p.matched) c.unmatched += 1;
    });
    return c;
  }, [photos]);

  const tabCount = (t: Tab): number => {
    if (t === 'all') return counts.total;
    if (t === 'review') return counts.review;
    if (t === 'failed') return counts.failed;
    return counts.unmatched;
  };

  const view = useMemo(() => photos.filter((p) => inTab(p, tab)), [photos, tab]);
  const sel = useMemo(() => photos.find((p) => p.id === selId) ?? null, [photos, selId]);

  /** The prototype's aside always describes the OUTLINED tile, i.e. one of the rows
   *  in the open tab. When the tab changes (or a write moves a row out of it) the
   *  selection follows the tab instead of pointing at a photo the grid no longer
   *  shows. */
  useEffect(() => {
    if (!view.length) return;
    if (!selId || !view.some((p) => p.id === selId)) setSelId(view[0].id);
  }, [view, selId]);

  const seg = (n: number): string => (counts.total ? `${(n / counts.total) * 100}%` : '0%');

  /* --------------------------------------------------------------- writes -- */

  const say = (msg: string) => setNotice(msg);

  /**
   * Approve / Reject — two real routes, chosen by what the photo is:
   *   · matched   → POST …/photos/:studentId/approve|reject (record status 2|3)
   *   · unmatched → PATCH …/photos/:photoId/review (asset review_status only)
   * The unmatched case used to be blocked on the client; the backend now allows
   * it (photos.controller.ts:34 → photos.service.ts:137 setReview), so every
   * tile keeps a live Approve — the prototype never disables it either.
   * The whole point of approving an unmatched photo: "Apply approved photos"
   * then attaches it by admission number (bulk-match = approved assets only).
   */
  const decide = async (p: PhotoRow, approve: boolean) => {
    const token = getToken();
    if (!token || !clientId || busyRef.current) return;
    setBusy(true);
    try {
      if (p.matched && p.student_id) {
        if (approve) await subVendorApi.approvePhoto(token, clientId, p.student_id);
        else await subVendorApi.rejectPhoto(token, clientId, p.student_id);
        say(
          `${p.student_name ?? 'Student'}: photo ${approve ? 'approved' : 'rejected'} (record status ${approve ? 2 : 3})`,
        );
      } else {
        const res = await subVendorApi.reviewPhoto(token, clientId, p.id, approve ? 'approved' : 'rejected');
        const who = p.admission_no ?? p.match_key ?? p.id;
        say(
          approve
            ? `Photo ${who} approved (review_status ${res.data?.review_status ?? 'approved'}). It is not attached to a student yet — ` +
                'press "Apply approved photos" to attach it by admission number.'
            : `Photo ${who} rejected (review_status ${res.data?.review_status ?? 'rejected'}). No student record was changed.`,
        );
      }
      await refresh();
    } catch (e) {
      say(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const onApprove = (p: PhotoRow) => void decide(p, true);

  const onReject = (p: PhotoRow) => {
    const who = p.student_name ?? (p.match_key ? 'photo ' + p.match_key : 'this photo');
    onSheet(
      'Reject photo',
      who + ' · ' + (client?.name ?? '—'),
      () => {
        void decide(p, false);
      },
      p.matched
        ? 'Rejecting sets the record photo status to 3 (Rejected). The school/student is asked to resend. The original file is never changed.'
        : 'This photo is not attached to a student yet, so the rejection is saved on the photo itself (review_status = rejected). No student record changes. The original file is never changed.',
      'Reject requested for ' + who,
    );
  };

  const applyApproved = () => {
    if (!clientId) return;
    if (busyRef.current) return;
    if (counts.approved === 0) {
      say('Nothing to apply yet — approve a matched photo first (bulk-match only attaches APPROVED photos).');
      return;
    }
    onSheet(
      'Apply approved photos',
      `${counts.approved} approved · ${client?.name ?? '—'}`,
      () => {
        void (async () => {
          const token = getToken();
          if (!token) return;
          setBusy(true);
          try {
            const res = await vendorApi.bulkMatchPhotos(token, clientId, {});
            const matched = (res as { data?: { matched?: number } }).data?.matched;
            say(
              `Apply finished — ${matched ?? 0} photo(s) attached to students by admission number. ` +
                'Only approved photos are applied; a record already inside a print order is never re-pointed.',
            );
            await refresh();
          } catch (e) {
            say(errText(e));
          } finally {
            setBusy(false);
          }
        })();
      },
      'Attaches every APPROVED photo to its student by admission number. Records already inside a print order are locked and skipped.',
      'Applying approved photos…',
    );
  };

  const sendCorrect = async (p: PhotoRow, file: Blob, kind: 'crop' | 'replace') => {
    const token = getToken();
    if (!token || !clientId) return;
    setBusy(true);
    try {
      const img = kind === 'crop' ? await cropToDataUrl(file, BG_COLORS.find((b) => b.id === bg)?.css ?? '#FFFFFF') : null;
      const body =
        kind === 'crop' && img
          ? { data_base64: img.base64, mime: img.mime, kind: 'crop' as const }
          : { data_base64: await readBase64(file), mime: (file as File).type || mimeOf((file as File).name ?? 'x.jpg'), kind: 'replace' as const };
      if (!body.data_base64) throw new Error('That file is not readable');
      const res = await subVendorApi.correctPhoto(token, clientId, p.id, body);
      const v = res.data?.version;
      say(
        kind === 'crop'
          ? `Crop saved as version ${v ?? '—'} — sent back to review (pending). The original is unchanged.`
          : `Photo replaced as version ${v ?? '—'} — sent back to review (pending). The original is unchanged.`,
      );
      await refresh();
    } catch (e) {
      say(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const onAdjustCrop = () => {
    if (!sel || busyRef.current) return;
    onSheet(
      'Adjust crop',
      `${sel.student_name ?? sel.match_key ?? 'Photo'} · background ${BG_COLORS.find((b) => b.id === bg)?.label ?? '—'}`,
      () => {
        const input = replaceRef.current;
        if (!input) return;
        input.dataset.kind = 'crop';
        input.click();
      },
      'Pick the same photo again: the console re-frames it to a 1:1 face tile on the chosen background, saves it as a NEW version and sends it back to review. The original file is never changed (C33).',
      'Pick the photo to re-frame',
    );
  };

  const onReplace = () => {
    if (!sel || busyRef.current) return;
    onSheet(
      'Replace photo',
      sel.student_name ?? sel.match_key ?? 'Photo',
      () => {
        const input = replaceRef.current;
        if (!input) return;
        input.dataset.kind = 'replace';
        input.click();
      },
      'The new file becomes a new version and goes back to review (pending). The original is kept.',
      'Pick the replacement photo',
    );
  };

  const onReplacePicked = (files: FileList | null) => {
    const input = replaceRef.current;
    const file = files?.[0];
    const kind = input?.dataset.kind === 'crop' ? 'crop' : 'replace';
    if (input) input.value = '';
    if (!file || !sel || busyRef.current) return;
    if (!IMG_RE.test(file.name) && file.type !== 'application/pdf') {
      say('Only JPG, PNG or WEBP pictures can be used here.');
      return;
    }
    if (file.size > PER_FILE_MAX) {
      say('That file is larger than 8 MB — the API body limit. Use a smaller picture.');
      return;
    }
    void sendCorrect(sel, file, kind);
  };

  /* -------------------------------------------------------------- uploads -- */

  const uploadFiles = async (files: { name: string; blob: Blob }[]) => {
    const token = getToken();
    if (!token || !clientId) return;
    if (!files.length) {
      say('No pictures found in that selection.');
      return;
    }
    setBusy(true);
    let ok = 0;
    let fail = 0;
    let lastErr = '';
    for (const f of files) {
      try {
        const base64 = await readBase64(f.blob);
        if (!base64) throw new Error('unreadable file');
        await api.uploadPhoto(token, clientId, {
          student_id: matchKeyOf(f.name),
          filename: f.name.split('/').pop() ?? f.name,
          data_base64: base64,
          mime: mimeOf(f.name),
        });
        ok += 1;
        say(`Uploading… ${ok}/${files.length} (${f.name.split('/').pop()})`);
      } catch (e) {
        fail += 1;
        lastErr = errText(e);
      }
    }
    setBusy(false);
    say(
      `Uploaded ${ok} of ${files.length} as PENDING${fail ? ` · ${fail} failed (${lastErr})` : ''}. ` +
        'Every upload waits for review — press Approve, then Apply approved photos.',
    );
    await refresh();
  };

  /** The prototype has ONE control, "Upload ZIP or folder". This input takes a ZIP
   *  or the pictures themselves, so both real paths stay reachable without a second
   *  button the prototype does not show. */
  const onUploadPicked = async (files: FileList | null) => {
    const input = zipRef.current;
    const list = files ? Array.from(files) : [];
    if (input) input.value = '';
    if (!list.length || busyRef.current) return;
    const zip = list.find((f) => /\.zip$/i.test(f.name) || f.type === 'application/zip');
    if (zip) {
      if (zip.size > 60 * 1024 * 1024) {
        say('That ZIP is larger than 60 MB — split it into smaller folders.');
        return;
      }
      setBusy(true);
      try {
        const buf = new Uint8Array(await zip.arrayBuffer());
        const entries = unzipSync(buf);
        const picked: { name: string; blob: Blob }[] = [];
        Object.keys(entries).forEach((name) => {
          if (name.endsWith('/') || !IMG_RE.test(name)) return;
          picked.push({ name, blob: new Blob([entries[name] as BlobPart], { type: mimeOf(name) }) });
        });
        setBusy(false);
        await uploadFiles(picked);
      } catch (e) {
        setBusy(false);
        say('That ZIP could not be read: ' + errText(e));
      }
      return;
    }
    const pics = list.filter((f) => IMG_RE.test(f.name));
    if (!pics.length) {
      say('No JPG, PNG or WEBP pictures in that selection — nothing was uploaded.');
      return;
    }
    void uploadFiles(pics.map((f) => ({ name: f.name, blob: f })));
  };

  /* ------------------------------------------------------------------ UI -- */

  const img = sel ? photoUrl(sel.processed_url) ?? photoUrl(sel.original_url) : null;
  const originalImg = sel ? photoUrl(sel.original_url) : null;
  const selState = sel ? stateOf(sel) : null;
  const attempts = sel ? Math.min(Number(sel.version ?? 1) || 1, MAX_ATTEMPTS) : 0;
  /** Amber note: the prototype's own sentence. Its bold lead is the server's reason
   *  ("Two faces found — the AI never guesses"), else the honest state label; the
   *  prototype tail is appended only when the reason does not already say it. */
  const noteLead = sel
    ? sel.ai_error?.trim() ||
      (selState === 'needs_review' || selState === 'processed' || selState === 'failed'
        ? CHIP[selState].label + '.'
        : '')
    : '';
  const noteTail = !noteLead
    ? ''
    : /never guesses/i.test(noteLead)
      ? (/[.!?]$/.test(noteLead) ? ' ' : '. ') + NOTE_ACTION
      : ' ' + NOTE_TAIL;
  const showNote = !!sel && (!!noteLead || !!(sel.processed_url && imgFailed));

  return (
    <>
      {/* Prototype header: back tile · "<school> · <code>" context line · h1 ·
          exactly two actions ("Upload ZIP or folder", "Apply N approved photos").
          The school context line IS the client picker — the console has no project
          route context, so this one control keeps the API scoped without adding a
          third button the prototype does not have. */}
      <div className="page-head" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ minWidth: 44, height: 44, padding: 0 }}
            data-a11="1"
            aria-label="Back to project workspace"
            onClick={() => onNav('p-projects')}
          >
            <Icon name="chevronLeft" size={18} />
          </button>
          <div>
            <select
              aria-label="School"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              style={{
                appearance: 'none',
                border: 0,
                padding: 0,
                background: 'transparent',
                fontSize: 13,
                color: 'var(--on-surface-variant)',
                cursor: 'pointer',
                maxWidth: 320,
              }}
            >
              {clients.length === 0 && <option value="">— no schools (GET /clients)</option>}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.school_code}
                </option>
              ))}
            </select>
            <h1 style={{ margin: '2px 0 0', fontSize: 28, fontWeight: 800 }}>AI Photo Studio</h1>
          </div>
        </div>
        <div className="head-actions" style={{ marginLeft: 'auto', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-disabled={busy || !clientId}
            style={busy || !clientId ? OFF : undefined}
            title="A ZIP of pictures, or the pictures themselves (one file per student, named with the admission number)"
            onClick={() => zipRef.current?.click()}
          >
            <Icon name="upload" size={16} /> Upload ZIP or folder
          </button>
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled={busy || !clientId || counts.approved === 0}
            style={busy || !clientId || counts.approved === 0 ? OFF : undefined}
            title={
              counts.approved === 0
                ? 'Approve at least one matched photo first — bulk-match only applies approved assets'
                : 'POST /clients/:id/photos/bulk-match'
            }
            onClick={applyApproved}
          >
            Apply {num(counts.approved)} approved photos
          </button>
          <input
            ref={zipRef}
            type="file"
            accept=".zip,application/zip,image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => void onUploadPicked(e.target.files)}
          />
          <input ref={replaceRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onReplacePicked(e.target.files)} />
        </div>
      </div>

      {error && (
        <section className="card sv2-body" style={{ borderColor: 'var(--danger)' }}>
          <h2>Could not load the photo queue</h2>
          <p>{error}</p>
          <p className="sv2-note">
            GET /clients/:id/photos is vendor-scoped. A school-side token gets an empty list by design (BR-004).
          </p>
        </section>
      )}

      {/* batch progress strip — the prototype's 5-part bar + tiles */}
      <section className="card" style={{ padding: '18px 22px', display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>Batch · {num(counts.total)} photos</span>
            <span style={{ fontSize: 12, color: 'var(--on-surface-variant)', fontFamily: 'var(--font-mono, ui-monospace)' }}>
              runs in the background
            </span>
          </div>
          <div style={{ display: 'flex', height: 10, borderRadius: 99, overflow: 'hidden', gap: 2, marginTop: 10, background: 'var(--outline-variant)' }}>
            <div style={{ width: seg(counts.success), background: 'var(--success)' }} />
            <div style={{ width: seg(counts.processing), background: 'var(--primary)' }} />
            <div style={{ width: seg(counts.review), background: 'var(--warn)' }} />
            <div style={{ width: seg(counts.failed), background: 'var(--danger)' }} />
            <div style={{ flex: 1, background: 'var(--outline-variant)' }} />
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
          {[
            ['Success', counts.success, 'var(--success)'],
            ['Processing', counts.processing, 'var(--primary)'],
            ['Needs review', counts.review, 'var(--warn)'],
            ['Failed', counts.failed, 'var(--danger)'],
            ['Queued', counts.queued, 'var(--on-surface-variant)'],
          ].map(([label, n, color]) => (
            <div key={String(label)}>
              <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{label}</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: String(color) }}>{num(Number(n))}</div>
            </div>
          ))}
        </div>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        {/* grid */}
        <section style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
            <div role="tablist" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--outline-variant)' }}>
              {TABS.map((t) => {
                const on = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    data-a11="1"
                    onClick={() => setTab(t.id)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: 9,
                      fontSize: 13,
                      fontWeight: 600,
                      border: 0,
                      cursor: 'pointer',
                      color: on ? (t.id === 'review' ? 'var(--warn)' : 'var(--primary)') : 'var(--on-surface-variant)',
                      background: on ? (t.id === 'review' ? 'var(--warn-container)' : 'var(--primary-container)') : 'transparent',
                    }}
                  >
                    {t.label} {num(tabCount(t.id))}
                  </button>
                );
              })}
            </div>
            <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              Matched by admission number, then roll number
            </span>
          </div>

          {loading && <p style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>Loading the photo queue…</p>}
          {!loading && !error && photos.length === 0 && (
            <section className="card sv2-body">
              <h2>No photos for this school yet</h2>
              <p>
                Upload a ZIP or a folder of pictures (one file per student, named with the admission number). The server
                registers every file as PENDING — nothing is auto-approved (C29).
              </p>
            </section>
          )}
          {!loading && photos.length > 0 && view.length === 0 && (
            <section className="card sv2-body">
              <h2>Nothing in “{TABS.find((t) => t.id === tab)?.label}”</h2>
              <p>The server returned {num(counts.total)} photo(s) for this school — none match this tab right now.</p>
            </section>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(132px,1fr))', gap: 12 }}>
            {view.map((p) => {
              const st = stateOf(p);
              const chip = chipOf(p);
              const src = photoUrl(p.processed_url) ?? photoUrl(p.original_url);
              const on = p.id === selId;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-a11="1"
                  onClick={() => setSelId(p.id)}
                  title={
                    (p.student_name ?? p.match_key ?? 'Photo') +
                    ' · ' +
                    (p.admission_no ?? '—') +
                    (p.matched ? '' : ' · unmatched')
                  }
                  style={{
                    position: 'relative',
                    borderRadius: 14,
                    overflow: 'hidden',
                    aspectRatio: '1 / 1',
                    background: 'var(--surface)',
                    border: '1px solid var(--outline-variant)',
                    outline: on ? '3px solid var(--primary)' : 'none',
                    outlineOffset: 2,
                    padding: 0,
                    cursor: 'pointer',
                    display: 'block',
                  }}
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt={p.student_name ?? 'Student photo'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--outline)' }}>
                      <Icon name="image" size={40} />
                    </span>
                  )}
                  {st === 'processing' && (
                    <span
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: 0,
                        height: 2,
                        background: 'var(--primary)',
                        boxShadow: '0 0 14px 3px color-mix(in srgb, var(--primary) 55%, transparent)',
                      }}
                    />
                  )}
                  <span
                    className={`chip ${chip.cls}`}
                    style={{ position: 'absolute', left: 8, bottom: 8, maxWidth: 'calc(100% - 16px)', overflow: 'hidden', textOverflow: 'ellipsis' }}
                    title={chip.full}
                  >
                    {chip.label}
                  </span>
                  {/* No "Unmatched" corner chip: the prototype's tiles carry only the
                      one reason chip, and the Unmatched tab already filters them. */}
                </button>
              );
            })}
          </div>

          {/* The prototype has no summary line under the grid. The only one kept is
              the honest data cap, and it appears only when the cap really hit. */}
          {!loading && view.length > 0 && counts.total >= 200 && (
            <p className="sv2-note">
              This read is capped at 200 rows per school (photos.service.ts list) — older photos are not shown here.
            </p>
          )}
        </section>

        {/* detail panel — prototype aside */}
        <aside
          className="card"
          style={{ flex: '1 1 400px', maxWidth: 460, minWidth: 0, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          {!sel ? (
            <>
              <div style={{ fontSize: 18, fontWeight: 700 }}>Pick a photo</div>
              <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.55 }}>
                Click any tile on the left to see the original, the processed 1:1 crop and its four decisions.
              </p>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{sel.student_name ?? '—'}</div>
                  <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                    <span style={{ fontFamily: 'var(--font-mono, ui-monospace)' }}>{sel.admission_no ?? sel.match_key ?? '—'}</span>
                    {' · '}
                    {sel.matched ? 'matched' : 'not matched'}
                    {sel.created_at ? ' · ' + when(sel.created_at) : ''}
                  </div>
                </div>
                {selState && <span className={`chip ${CHIP[selState].cls}`}>{CHIP[selState].label}</span>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
                <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      position: 'relative',
                      aspectRatio: '3 / 4',
                      borderRadius: 14,
                      overflow: 'hidden',
                      background: 'var(--surface-container)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {originalImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={originalImg}
                        alt="Original"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={() => setImgFailed(true)}
                      />
                    ) : (
                      <Icon name="image" size={30} />
                    )}
                  </div>
                  <figcaption style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>Original · never changed</figcaption>
                </figure>
                <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      position: 'relative',
                      aspectRatio: '1 / 1',
                      borderRadius: 14,
                      overflow: 'hidden',
                      background: 'var(--surface)',
                      border: '2px solid var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img}
                        alt="Processed crop"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={() => setImgFailed(true)}
                      />
                    ) : (
                      <Icon name="image" size={26} />
                    )}
                    <span
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: 8,
                        fontSize: 10,
                        fontWeight: 600,
                        padding: '2px 6px',
                        borderRadius: 5,
                        background: 'var(--primary)',
                        color: 'var(--on-primary)',
                        fontFamily: 'var(--font-mono, ui-monospace)',
                      }}
                    >
                      1:1
                    </span>
                  </div>
                  <figcaption style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                    Suggested crop · centre 1:1 · v{sel.version ?? '—'}
                  </figcaption>
                </figure>
              </div>

              {showNote && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: 'var(--warn-container)',
                    border: '1px solid color-mix(in srgb, var(--warn) 32%, transparent)',
                    display: 'flex',
                    gap: 12,
                  }}
                >
                  <span style={{ color: 'var(--warn)', flex: 'none' }}>
                    <Icon name="alertCircle" size={20} />
                  </span>
                  <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--on-surface-variant)' }}>
                    {noteLead ? (
                      <>
                        {/* Prototype copy: "Two faces found. The AI never guesses. Pick the
                            right face, adjust the crop or upload a new photo." The bold lead is
                            the server's own reason, or the honest state label when the server
                            gave none — never a problem the AI did not report. */}
                        <strong style={{ color: 'var(--on-surface)' }}>{noteLead}</strong>
                        {noteTail}
                      </>
                    ) : (
                      <>
                        <strong style={{ color: 'var(--on-surface)' }}>Preview could not be loaded.</strong> The file is
                        stored at <code>{sel.processed_url}</code>; the API serves <code>uploads/</code> (main.ts:39-41),
                        so this path returned no image — most likely the file lives on another backend instance. The stored
                        file itself is unchanged.
                      </>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
                  Background
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {BG_COLORS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      data-a11="1"
                      aria-label={b.label}
                      title={b.label}
                      onClick={() => setBg(b.id)}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: b.css,
                        border: '1px solid var(--outline-variant)',
                        boxShadow: bg === b.id ? '0 0 0 2px var(--surface), 0 0 0 4px var(--primary)' : 'none',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  data-a11="1"
                  aria-disabled={busy}
                  style={busy ? OFF : undefined}
                  onClick={onAdjustCrop}
                >
                  Adjust crop
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  data-a11="1"
                  aria-disabled={busy}
                  style={busy ? OFF : undefined}
                  onClick={onReplace}
                >
                  Replace photo
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  data-a11="1"
                  style={busy ? OFF : { color: 'var(--danger)', borderColor: 'var(--danger)' }}
                  aria-disabled={busy}
                  title={
                    sel.matched
                      ? 'POST …/photos/:studentId/reject — record status 3'
                      : 'PATCH …/photos/:photoId/review {decision:"rejected"} — photo-level decision, no student record yet'
                  }
                  onClick={() => onReject(sel)}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-a11="1"
                  aria-disabled={busy}
                  style={busy ? OFF : undefined}
                  title={
                    sel.matched
                      ? 'POST …/photos/:studentId/approve — record status 2'
                      : 'PATCH …/photos/:photoId/review {decision:"approved"} — then Apply approved photos attaches it'
                  }
                  onClick={() => onApprove(sel)}
                >
                  <Icon name="check" size={16} /> Approve
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--on-surface-variant)', borderTop: '1px solid var(--outline-variant)', paddingTop: 12 }}>
                <Icon name="clock" size={14} />
                Every decision is saved with who and when. Attempt {attempts} of {MAX_ATTEMPTS}.
              </div>

              {!sel.matched && (
                <p className="sv2-note" style={{ margin: 0 }}>
                  No student carries this admission number yet, so Approve / Reject save the decision on the photo
                  itself (<code>PATCH /clients/:id/photos/:photoId/review</code>). Press <b>Apply approved photos</b>
                  afterwards to attach it by admission number — nothing is written to a student record until then.
                </p>
              )}
            </>
          )}
        </aside>
      </div>

      {notice && (
        <div
          className="card"
          role="status"
          style={{ padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}
        >
          <Icon name="checkCircle" size={16} />
          <span style={{ flex: 1 }}>{notice}</span>
          <button type="button" className="btn btn-text btn-sm" data-a11="1" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      {busy && (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: 0, right: 0, top: 0, height: 3, background: 'var(--primary)', zIndex: 60 }}
        />
      )}

      {/* The prototype ends at the aside — no extra bulk panel, no extra upload
          button (fix 6: only the prototype's own controls are rendered). */}
    </>
  );
}
