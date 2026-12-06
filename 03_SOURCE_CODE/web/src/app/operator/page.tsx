'use client';

/**
 * Machine Operator — Record stage progress (real, C45 assigned-operator only).
 * POST /ops/stages/:assignmentId/progress — body StageProgressDto:
 *   { startedAt?, completedAt?, quantity?, wastage?, remarks? } (ops.service.ts)
 *
 * The operator CANNOT list their assigned stages — there is no GET for it. The
 * assignmentId therefore comes from the Production Manager (honest note, never
 * a fabricated "my tasks" list). The server re-checks that the caller is the
 * ASSIGNED operator; a non-assigned operator gets 403.
 */

import { useState } from 'react';
import { opsApi } from '@/lib/api';
import { getToken } from '@/lib/session';

export default function OperatorRecordProgressPage() {
  const [assignmentId, setAssignmentId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [wastage, setWastage] = useState('');
  const [startedAt, setStartedAt] = useState('');
  const [completedAt, setCompletedAt] = useState('');
  const [remarks, setRemarks] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function recordProgress() {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      return;
    }
    const body: Record<string, unknown> = {};
    if (startedAt) body.startedAt = new Date(startedAt).toISOString();
    if (completedAt) body.completedAt = new Date(completedAt).toISOString();
    if (quantity !== '') body.quantity = Number(quantity);
    if (wastage !== '') body.wastage = Number(wastage);
    if (remarks) body.remarks = remarks;

    setBusy(true);
    setError(null);
    setNotice(null);
    opsApi
      .recordStageProgress(token, assignmentId, body)
      .then((res) => {
        setNotice(
          `Progress recorded (status: ${res.status ?? 'recorded'}).` +
            (body.quantity !== undefined ? ` Quantity ${body.quantity}.` : ''),
        );
        setQuantity('');
        setWastage('');
        setRemarks('');
        setStartedAt('');
        setCompletedAt('');
      })
      .catch((e) =>
        setError(
          e instanceof Error
            ? e.message
            : 'Could not record progress — you may not be the assigned operator.',
        ),
      )
      .finally(() => setBusy(false));
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Record stage progress</h1>
      <p className="mt-1 text-sm text-slate-600">
        Assigned-operator only (C45). The assignmentId comes from the Production
        Manager — there is no endpoint that lists your assigned stages here.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <section className="mt-6 max-w-xl rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Progress</h2>
        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="text-sm text-slate-600">Assignment ID (required)</span>
            <input
              value={assignmentId}
              onChange={(e) => setAssignmentId(e.target.value)}
              placeholder="Assignment ID from the Production Manager"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm text-slate-600">Quantity</span>
              <input
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                type="number"
                min="0"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-sm text-slate-600">Wastage</span>
              <input
                value={wastage}
                onChange={(e) => setWastage(e.target.value)}
                type="number"
                min="0"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm text-slate-600">Started at</span>
              <input
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                type="datetime-local"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-sm text-slate-600">Completed at</span>
              <input
                value={completedAt}
                onChange={(e) => setCompletedAt(e.target.value)}
                type="datetime-local"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-sm text-slate-600">Remarks</span>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Machine, material, file or quality issue — the Production Manager is notified."
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            onClick={recordProgress}
            disabled={busy || !assignmentId}
            className="w-full rounded bg-[#4F46E5] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? 'Recording…' : 'Record progress'}
          </button>
          <p className="text-xs text-slate-500">
            Assigned projects/stages only — you never see finance or margin data
            (C73). Assign / mark-ready / dispatch rest with the Production Manager.
          </p>
        </div>
      </section>
    </div>
  );
}
