'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * Super-admin platform settings (Wave 3). GET /settings/platform lists the
 * platform-scope key/value settings; PUT upserts one. Scope resolution is
 * server-side (platform scope requires super_admin); the role field is shown
 * when present.
 */
interface SettingRow {
  key: string;
  value: string;
  role?: string | null;
}

export default function AdminSettingsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [rows, setRows] = useState<SettingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  // new-setting form
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  const isSuperAdmin = role === 'super_admin';

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    adminApi
      .listSettings(token, 'platform')
      .then((res) => setRows(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load settings'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  async function save(key: string, value: string) {
    const token = getToken();
    if (!token) return;
    setBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      await adminApi.putSetting(token, 'platform', { key, value });
      setNotice(`Saved “${key}”.`);
      setRows((prev) => {
        const i = prev.findIndex((r) => r.key === key);
        if (i >= 0) {
          const next = [...prev];
          next[i] = { ...next[i], value };
          return next;
        }
        return [...prev, { key, value }];
      });
    } catch (e: any) {
      setError(e.message || 'Save failed');
    } finally {
      setBusyKey(null);
    }
  }

  async function addSetting() {
    if (!newKey.trim()) return;
    await save(newKey.trim(), newValue);
    setNewKey('');
    setNewValue('');
  }

  if (!isSuperAdmin && role !== null) {
    return (
      <div className="rounded border border-[var(--outline-variant)] bg-[var(--surface-container)] p-6 text-center text-[var(--on-surface-variant)]">
        Super admin only.
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Platform Settings</h1>
      <p className="mt-1 text-sm text-slate-600">
        Platform-scope key/value settings (upsert).
      </p>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {notice && <p className="mt-4 text-sm text-green-700">{notice}</p>}

      <div className="mt-6 flex gap-2">
        <input
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder="key"
          className="rounded border border-slate-300 px-3 py-1.5 text-sm"
        />
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="value"
          className="rounded border border-slate-300 px-3 py-1.5 text-sm"
        />
        <button
          onClick={() => void addSetting()}
          disabled={!newKey.trim()}
          className="rounded bg-[var(--primary)] px-3 py-1.5 text-sm text-[var(--on-primary)] disabled:opacity-50"
        >
          Add
        </button>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading settings…</p>
      ) : rows.length === 0 ? (
        <div className="mt-6 rounded border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          No platform settings yet.
        </div>
      ) : (
        <ul className="mt-6 divide-y rounded border border-slate-200 bg-white">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 px-4 py-3">
              <span className="w-56 shrink-0 font-mono text-sm text-slate-900">{r.key}</span>
              {r.role && (
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  role: {r.role}
                </span>
              )}
              <SettingValue
                initial={r.value}
                busy={busyKey === r.key}
                onSave={(v) => void save(r.key, v)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SettingValue({
  initial,
  busy,
  onSave,
}: {
  initial: string;
  busy: boolean;
  onSave: (v: string) => void;
}) {
  const [val, setVal] = useState(initial);
  return (
    <div className="flex flex-1 items-center gap-2">
      <input
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
      />
      <button
        onClick={() => onSave(val)}
        disabled={busy || val === initial}
        className="rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {busy ? '…' : 'Save'}
      </button>
    </div>
  );
}