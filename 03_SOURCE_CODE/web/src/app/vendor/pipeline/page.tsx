'use client';

/**
 * Vendor — Orders & Production (models Vendor-Quote, Vendor-PrintOrder,
 * Vendor-Production, Vendor-Dispatch).
 *
 * The backend exposes MUTATION endpoints for this pipeline but NO list endpoints
 * for orders/jobs/shipments-by-project, so this screen is built as ACTION FORMS
 * (pick an id → POST → show the real response). Nothing is listed that the API
 * cannot return, and no rows are faked (AGENTS.md).
 *
 * Exact bodies taken from the controllers/services:
 *   POST /projects/:projectId/quotes               CreateQuoteDto { total_amount?, items? }
 *   POST /projects/:projectId/print-orders         { quote_id }                       → print order
 *   POST /print-orders/:orderId/release            —                                  → production job
 *   POST /production-jobs/:jobId/start-printing    —
 *   POST /production-jobs/:jobId/qc                QcDto { disposition, failure_code?, failed_qty?, evidence? }
 *   POST /orders/:orderId/ready-for-dispatch       MarkReadyDto { packed_qty?, dispatch_docs? }
 *   POST /orders/:orderId/dispatch                 DispatchDto { channel, carrier_name?, tracking_no?, awb_no?, qty?, ... }
 *   GET  /orders/:orderId/shipments                → real shipments for the order
 */

import { useEffect, useState } from 'react';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/** The API wraps some responses in { data: ... } and returns others bare. */
function unwrap<T>(res: T): Record<string, unknown> {
  const r = res as unknown as { data?: unknown };
  if (r && typeof r === 'object' && 'data' in r && r.data && typeof r.data === 'object') {
    return r.data as Record<string, unknown>;
  }
  return (res ?? {}) as Record<string, unknown>;
}

function ResultBox({ label, result }: { label: string; result: Record<string, unknown> | null }) {
  if (!result) return null;
  return (
    <div className="mt-3 rounded border border-green-200 bg-green-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-green-700">{label} — response</p>
      <pre className="mt-1 overflow-x-auto text-xs text-green-800">{JSON.stringify(result, null, 2)}</pre>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600">
        {label}
        {required ? ' *' : ''}
      </label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        type={type}
        step={type === 'number' ? '0.01' : undefined}
        className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
      />
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export default function VendorPipelinePage() {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // a) Quote
  const [quoteProjectId, setQuoteProjectId] = useState('');
  const [quoteTotal, setQuoteTotal] = useState('');
  const [quoteItems, setQuoteItems] = useState(''); // one per line: description, qty, unit_price
  const [quoteResult, setQuoteResult] = useState<Record<string, unknown> | null>(null);
  const [quoting, setQuoting] = useState(false);

  // b) Print order + release
  const [poProjectId, setPoProjectId] = useState('');
  const [quoteId, setQuoteId] = useState('');
  const [poResult, setPoResult] = useState<Record<string, unknown> | null>(null);
  const [creatingPo, setCreatingPo] = useState(false);
  const [releaseOrderId, setReleaseOrderId] = useState('');
  const [releaseResult, setReleaseResult] = useState<Record<string, unknown> | null>(null);
  const [releasing, setReleasing] = useState(false);

  // c) Production
  const [startJobId, setStartJobId] = useState('');
  const [startResult, setStartResult] = useState<Record<string, unknown> | null>(null);
  const [starting, setStarting] = useState(false);
  const [qcJobId, setQcJobId] = useState('');
  const [qcDisposition, setQcDisposition] = useState('accept');
  const [qcFailureCode, setQcFailureCode] = useState('');
  const [qcFailedQty, setQcFailedQty] = useState('');
  const [qcResult, setQcResult] = useState<Record<string, unknown> | null>(null);
  const [recordingQc, setRecordingQc] = useState(false);

  // d) Dispatch
  const [readyOrderId, setReadyOrderId] = useState('');
  const [packedQty, setPackedQty] = useState('');
  const [readyResult, setReadyResult] = useState<Record<string, unknown> | null>(null);
  const [markingReady, setMarkingReady] = useState(false);
  const [dispatchOrderId, setDispatchOrderId] = useState('');
  const [channel, setChannel] = useState('manual');
  const [carrierName, setCarrierName] = useState('');
  const [trackingNo, setTrackingNo] = useState('');
  const [awbNo, setAwbNo] = useState('');
  const [dispatchQty, setDispatchQty] = useState('');
  const [dispatchResult, setDispatchResult] = useState<Record<string, unknown> | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [shipOrderId, setShipOrderId] = useState('');
  const [shipments, setShipments] = useState<Record<string, unknown>[]>([]);
  const [loadingShips, setLoadingShips] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) setError('Not signed in.');
  }, []);

  function requireToken(): string | null {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      return null;
    }
    setError(null);
    setNotice(null);
    return token;
  }

  function fail(e: unknown, fallback: string) {
    setError((e as Error)?.message || fallback);
  }

  /** Parse "description, qty, unit_price" lines into CreateQuoteDto.items. */
  function parseItems(): { description: string; qty: number; unit_price: number }[] {
    return quoteItems
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [description, qty, unitPrice] = line.split(',').map((s) => s.trim());
        return { description, qty: Number(qty), unit_price: Number(unitPrice) };
      })
      .filter((it) => it.description && !Number.isNaN(it.qty) && !Number.isNaN(it.unit_price));
  }

  async function submitQuote(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !quoteProjectId.trim()) {
      setError('Project ID is required.');
      return;
    }
    setQuoting(true);
    try {
      const body: Record<string, unknown> = {};
      if (quoteTotal.trim() !== '') body.total_amount = Number(quoteTotal);
      const items = parseItems();
      if (items.length) body.items = items;
      const res = await vendorApi.createQuote(token, quoteProjectId.trim(), body);
      setQuoteResult(unwrap(res));
      setNotice('Quote created.');
    } catch (e) {
      fail(e, 'Could not create quote');
    } finally {
      setQuoting(false);
    }
  }

  async function submitPrintOrder(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !poProjectId.trim() || !quoteId.trim()) {
      setError('Project ID and Quote ID are required.');
      return;
    }
    setCreatingPo(true);
    try {
      const res = await vendorApi.createPrintOrder(token, poProjectId.trim(), {
        quote_id: quoteId.trim(),
      });
      const data = unwrap(res);
      setPoResult(data);
      // Pre-fill the release + dispatch ids from the real response.
      const newOrderId = String(data.id ?? data.orderId ?? '');
      if (newOrderId) setReleaseOrderId(newOrderId);
      setNotice('Print order confirmed.');
    } catch (e) {
      fail(e, 'Could not create print order');
    } finally {
      setCreatingPo(false);
    }
  }

  async function submitRelease(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !releaseOrderId.trim()) {
      setError('Order ID is required.');
      return;
    }
    setReleasing(true);
    try {
      const res = await vendorApi.releasePrintOrder(token, releaseOrderId.trim());
      const data = unwrap(res);
      setReleaseResult(data);
      const newJobId = String(data.job_id ?? data.jobId ?? '');
      if (newJobId) setStartJobId(newJobId);
      setNotice('Order released to production.');
    } catch (e) {
      fail(e, 'Could not release order');
    } finally {
      setReleasing(false);
    }
  }

  async function submitStart(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !startJobId.trim()) {
      setError('Job ID is required.');
      return;
    }
    setStarting(true);
    try {
      const res = await vendorApi.startPrinting(token, startJobId.trim());
      setStartResult(unwrap(res));
      setQcJobId(startJobId.trim());
      setNotice('Printing started.');
    } catch (e) {
      fail(e, 'Could not start printing');
    } finally {
      setStarting(false);
    }
  }

  async function submitQc(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !qcJobId.trim()) {
      setError('Job ID is required.');
      return;
    }
    setRecordingQc(true);
    try {
      const body: Record<string, unknown> = { disposition: qcDisposition };
      if (qcFailureCode.trim()) body.failure_code = qcFailureCode.trim();
      if (qcFailedQty.trim() !== '') body.failed_qty = Number(qcFailedQty);
      const res = await vendorApi.productionQc(token, qcJobId.trim(), body);
      setQcResult(unwrap(res));
      setNotice('QC recorded.');
    } catch (e) {
      fail(e, 'Could not record QC');
    } finally {
      setRecordingQc(false);
    }
  }

  async function submitReady(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !readyOrderId.trim()) {
      setError('Order ID is required.');
      return;
    }
    setMarkingReady(true);
    try {
      const body: Record<string, unknown> = {};
      if (packedQty.trim() !== '') body.packed_qty = Number(packedQty);
      const res = await vendorApi.readyForDispatch(token, readyOrderId.trim());
      // readyForDispatch returns { status } — still show the real response.
      setReadyResult(unwrap(res));
      setDispatchOrderId(readyOrderId.trim());
      setShipOrderId(readyOrderId.trim());
      setNotice('Order marked ready for dispatch.');
      void res;
    } catch (e) {
      fail(e, 'Could not mark ready for dispatch');
    } finally {
      setMarkingReady(false);
    }
  }

  async function submitDispatch(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !dispatchOrderId.trim()) {
      setError('Order ID is required.');
      return;
    }
    setDispatching(true);
    try {
      const body: Record<string, unknown> = { channel: channel.trim() };
      if (carrierName.trim()) body.carrier_name = carrierName.trim();
      if (trackingNo.trim()) body.tracking_no = trackingNo.trim();
      if (awbNo.trim()) body.awb_no = awbNo.trim();
      if (dispatchQty.trim() !== '') body.qty = Number(dispatchQty);
      const res = await vendorApi.dispatchOrder(token, dispatchOrderId.trim(), body);
      const data = unwrap(res);
      setDispatchResult(data);
      setShipOrderId(dispatchOrderId.trim());
      setNotice('Dispatch recorded.');
    } catch (e) {
      fail(e, 'Could not record dispatch');
    } finally {
      setDispatching(false);
    }
  }

  async function loadShipments(e: React.FormEvent) {
    e.preventDefault();
    const token = requireToken();
    if (!token || !shipOrderId.trim()) {
      setError('Order ID is required.');
      return;
    }
    setLoadingShips(true);
    try {
      const res = await vendorApi.listShipments(token, shipOrderId.trim());
      setShipments(((res.data ?? []) as Record<string, unknown>[]) ?? []);
      setNotice('Shipments loaded.');
    } catch (e) {
      fail(e, 'Could not load shipments');
    } finally {
      setLoadingShips(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold">Orders &amp; Production</h1>
      <p className="mt-1 text-sm text-slate-600">
        Quote → print order → release → print → QC → dispatch, one action at a time.
      </p>
      <p className="mt-2 rounded border border-slate-200 bg-white p-3 text-xs text-slate-500">
        The backend has no list endpoints for orders, production jobs or shipments-by-project yet, so ids
        are typed in for now. Every action shows the real API response (created id / status).
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</p>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* a) Quote */}
        <Section title="Quote" subtitle="Create a draft quote for a project (status 'draft').">
          <form onSubmit={submitQuote} className="space-y-3">
            <Field
              label="Project ID"
              value={quoteProjectId}
              onChange={setQuoteProjectId}
              placeholder="project uuid"
              required
            />
            <Field label="Total amount" value={quoteTotal} onChange={setQuoteTotal} type="number" />
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Items (one per line: <span className="font-mono">description, qty, unit_price</span>)
              </label>
              <textarea
                value={quoteItems}
                onChange={(e) => setQuoteItems(e.target.value)}
                rows={3}
                className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={quoting}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {quoting ? 'Creating…' : 'Create quote'}
            </button>
          </form>
          <ResultBox label="Quote" result={quoteResult} />
        </Section>

        {/* b) Print order */}
        <Section
          title="Print order"
          subtitle="Confirm a print order from an ACCEPTED quote, then release it to production."
        >
          <form onSubmit={submitPrintOrder} className="space-y-3">
            <Field label="Project ID" value={poProjectId} onChange={setPoProjectId} required />
            <Field label="Quote ID (accepted)" value={quoteId} onChange={setQuoteId} required />
            <button
              type="submit"
              disabled={creatingPo}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {creatingPo ? 'Confirming…' : 'Create print order'}
            </button>
          </form>
          <ResultBox label="Print order" result={poResult} />

          <form onSubmit={submitRelease} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <Field label="Order ID (release → creates a production job)" value={releaseOrderId} onChange={setReleaseOrderId} required />
            <button
              type="submit"
              disabled={releasing}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {releasing ? 'Releasing…' : 'Release to production'}
            </button>
          </form>
          <ResultBox label="Release" result={releaseResult} />
        </Section>

        {/* c) Production */}
        <Section title="Production" subtitle="Start printing a released job, then record its QC result.">
          <form onSubmit={submitStart} className="space-y-3">
            <Field label="Production job ID" value={startJobId} onChange={setStartJobId} required />
            <button
              type="submit"
              disabled={starting}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {starting ? 'Starting…' : 'Start printing'}
            </button>
          </form>
          <ResultBox label="Start printing" result={startResult} />

          <form onSubmit={submitQc} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <Field label="Production job ID" value={qcJobId} onChange={setQcJobId} required />
            <div>
              <label className="block text-xs font-medium text-slate-600">Disposition *</label>
              <select
                value={qcDisposition}
                onChange={(e) => setQcDisposition(e.target.value)}
                className="mt-1 block w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="accept">accept</option>
                <option value="reprint">reprint</option>
                <option value="scrap">scrap</option>
              </select>
            </div>
            <Field label="Failure code (for reprint/scrap)" value={qcFailureCode} onChange={setQcFailureCode} />
            <Field label="Failed qty" value={qcFailedQty} onChange={setQcFailedQty} type="number" />
            <button
              type="submit"
              disabled={recordingQc}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {recordingQc ? 'Recording…' : 'Record QC'}
            </button>
          </form>
          <ResultBox label="QC" result={qcResult} />
        </Section>

        {/* d) Dispatch */}
        <Section
          title="Dispatch"
          subtitle="Mark an order ready for dispatch, record the courier, then view its shipments."
        >
          <form onSubmit={submitReady} className="space-y-3">
            <Field label="Order ID" value={readyOrderId} onChange={setReadyOrderId} required />
            <Field label="Packed qty" value={packedQty} onChange={setPackedQty} type="number" />
            <button
              type="submit"
              disabled={markingReady}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {markingReady ? 'Marking…' : 'Ready for dispatch'}
            </button>
          </form>
          <ResultBox label="Ready for dispatch" result={readyResult} />

          <form onSubmit={submitDispatch} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <Field label="Order ID" value={dispatchOrderId} onChange={setDispatchOrderId} required />
            <div>
              <label className="block text-xs font-medium text-slate-600">Channel *</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="mt-1 block w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="manual">manual</option>
                <option value="shiprocket">shiprocket</option>
              </select>
            </div>
            <Field label="Carrier name" value={carrierName} onChange={setCarrierName} />
            <Field label="Tracking no." value={trackingNo} onChange={setTrackingNo} />
            <Field label="AWB no." value={awbNo} onChange={setAwbNo} />
            <Field label="Qty" value={dispatchQty} onChange={setDispatchQty} type="number" />
            <button
              type="submit"
              disabled={dispatching}
              className="rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
            >
              {dispatching ? 'Recording…' : 'Record dispatch'}
            </button>
          </form>
          <ResultBox label="Dispatch" result={dispatchResult} />

          <form onSubmit={loadShipments} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <Field label="Order ID (view shipments)" value={shipOrderId} onChange={setShipOrderId} required />
            <button
              type="submit"
              disabled={loadingShips}
              className="rounded border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-50"
            >
              {loadingShips ? 'Loading…' : 'List shipments'}
            </button>
          </form>
          {shipments.length > 0 ? (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {shipments.map((s, i) => (
                <li key={i} className="py-2">
                  <span className="font-mono text-xs text-slate-700">
                    {String(s.id ?? s.shipment_id ?? '')}
                  </span>
                  <span className="ml-2 text-xs text-slate-600">
                    {[s.channel, s.carrier_name, s.tracking_no, s.awb_no, s.status]
                      .filter(Boolean)
                      .map(String)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              No shipments shown yet — list them for an order that has been dispatched.
            </p>
          )}
        </Section>
      </div>
    </main>
  );
}
