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
      <div className="page-head">
        <div>
          <h1>Record stage progress</h1>
          <p>Assigned-operator only (C45). The assignmentId comes from the Production Manager — there is no endpoint that lists your assigned stages here.</p>
        </div>
      </div>

      {error && <div className="banner danger">{error}</div>}
      {notice && <div className="banner success">{notice}</div>}

      <section className="card" style={{ maxWidth: 640, marginTop: 20 }}>
        <div className="card-head">
          <div className="card-title">Progress</div>
        </div>
        <div style={{ padding: 16 }}>
          <label className="field">
            <span>Assignment ID (required)</span>
            <input
              value={assignmentId}
              onChange={(e) => setAssignmentId(e.target.value)}
              placeholder="Assignment ID from the Production Manager"
            />
          </label>
          <div className="form-row">
            <label className="field">
              <span>Quantity</span>
              <input value={quantity} onChange={(e) => setQuantity(e.target.value)} type="number" min="0" />
            </label>
            <label className="field">
              <span>Wastage</span>
              <input value={wastage} onChange={(e) => setWastage(e.target.value)} type="number" min="0" />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span>Started at</span>
              <input value={startedAt} onChange={(e) => setStartedAt(e.target.value)} type="datetime-local" />
            </label>
            <label className="field">
              <span>Completed at</span>
              <input value={completedAt} onChange={(e) => setCompletedAt(e.target.value)} type="datetime-local" />
            </label>
          </div>
          <label className="field">
            <span>Remarks</span>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Machine, material, file or quality issue — the Production Manager is notified."
            />
          </label>
          <button onClick={recordProgress} disabled={busy || !assignmentId} className="btn btn-primary">
            {busy ? 'Recording…' : 'Record progress'}
          </button>
          <p className="hint" style={{ marginTop: 12 }}>
            Assigned projects/stages only — you never see finance or margin data (C73). Assign / mark-ready / dispatch rest with the Production Manager.
          </p>
        </div>
      </section>
    </div>
  );
}
