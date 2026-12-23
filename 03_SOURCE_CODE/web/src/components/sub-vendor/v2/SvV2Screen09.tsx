'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { formSettingsApi, subVendorApi, type FormSettingField, type FormSettingInput, type FormSettingsDoc } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen 10 "Form settings" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html` — the body is
 * the embedded `SV_PROTO["Vendor-FormSettings"]` document, mounted by
 * `SV_screens.formsettings` (:5501) and routed by
 * `SV_PROTO_ROUTE["Vendor-FormSettings"] = "formsettings"` (:2538). Live nav
 * number is **10** (`… 09 Student data import · 10 Form settings`), so the
 * shell's Go-to box `10` / `navTo('formsettings')` opens this screen.
 *
 * Prototype contract, block for block:
 *   head    back-to-project · "Form settings" · "<school> · what teachers and
 *           the app collect" · `Reset to defaults` (b2) · `Save changes` (b1)
 *   table   one `.card`, header row Field / Show / Required / Teacher can edit
 *           (grid `minmax(0,2fr) 70px 80px 110px`), then 11 rows with `.tg`
 *           toggles: `off` = unchecked, `lk` = locked (Admission number, with a
 *           "Protected" chip), chips `Sensitive` (Aadhaar) and `Custom` (House,
 *           Bus route), and the per-row hint under the label
 *   footer  "Add custom field" + "Text, number, date or dropdown"
 *   aside   "Live preview · Teacher app" phone + "Changes apply to new entries.
 *           Classes already verified and locked need a change request."
 *
 * Visual-gap pass (three CSS-level deltas the parity audit flagged, all closed
 * against the prototype, no new tokens):
 *   head    `.fs-headbar` — white bar + 1px bottom border, 42x42 icon-only back
 *           button, 20px/800 title, 13px subtitle, actions right (proto:36-51)
 *   row     Blood group row tinted #F7F8FF + its Required toggle `.flip`
 *           (proto:112-120, .tg.flip at :23 with flipbg/flipk :27-28); the
 *           preview's "*" pulses in step (proto:222 star)
 *   type    `.lbl` = proto:13 (11px/700/.08em/uppercase) for the aside title and
 *           the table header; `.hint` = the console's hint type for row hints
 *
 * API — every call is the real controller route (api.ts `formSettingsApi`,
 * verified against `backend/src/modules/clients/form-settings.controller.ts`):
 *   GET    /clients/:clientId/form-settings                  — the field doc
 *   PATCH  /clients/:clientId/form-settings  { fields:[...] } — "Save changes"
 *   DELETE /clients/:clientId/form-settings/custom/:fieldId   — custom row ✕
 *   POST   /clients/:clientId/form-settings/reset             — "Reset to defaults"
 *   GET    /clients                                          — the school picker
 * Every write is a REAL upsert into `form_settings` (settings.fields.student),
 * so a save survives a reload — no local-only success path.
 *
 * HONEST GAPS (named on screen, never faked):
 *   · GET returns `source:'prototype-defaults'` when the school has never saved
 *     settings; that default set is the prototype's own 11 rows (server-side
 *     PROTOTYPE_FORM_FIELDS), and the screen says so with a chip instead of
 *     pretending a save happened.
 *   · The controller gates on `@RequireScope('vendor')` only — there is no
 *     `vendor_admin` role gate, so ANY login of this vendor (vendor_admin or
 *     vendor_staff) can save. Owner decision whether that must be admin-only.
 *   · The prototype has no delete affordance for a custom row; the ✕ on a
 *     custom row is the wiring for DELETE /…/custom/:fieldId (task requirement),
 *     rendered only on rows the server marked `custom:true`.
 */

const TYPE_LABEL: Record<string, string> = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  dropdown: 'Dropdown',
  photo: 'Photo',
};

/** `fields` as the console sends them back — only the whitelisted flags. */
function toInput(f: FormSettingField): FormSettingInput {
  const out: FormSettingInput = {
    key: f.key,
    show: f.show,
    required: f.required,
    teacherEditable: f.teacherEditable,
    order: f.order,
  };
  if (f.custom) {
    out.label = f.label;
    out.type = f.type;
    out.options = f.options;
  }
  return out;
}

/** Dirty = any toggle differs from what the server last returned. */
function sameFields(a: FormSettingField[], b: FormSettingField[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((f, i) => {
    const g = b[i];
    return (
      g &&
      f.key === g.key &&
      f.show === g.show &&
      f.required === g.required &&
      f.teacherEditable === g.teacherEditable
    );
  });
}

/** Prototype footer: "Add custom field · Text, number, date or dropdown". */
const NEW_TYPES: { key: 'text' | 'number' | 'date' | 'dropdown'; label: string }[] = [
  { key: 'text', label: 'Text' },
  { key: 'number', label: 'Number' },
  { key: 'date', label: 'Date' },
  { key: 'dropdown', label: 'Dropdown' },
];

const KEY_RE = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;

function Toggle({
  on,
  locked,
  disabled,
  flip,
  label,
  title,
  onClick,
}: {
  on: boolean;
  locked?: boolean;
  disabled?: boolean;
  flip?: boolean;
  label: string;
  title?: string;
  onClick?: () => void;
}) {
  /* NB: never use the `disabled` attribute in a v2 screen. The shell's
     "unlock disabled buttons" effect (SvV2Shell `[disabled]` → `data-fxlock`)
     rewrites it into a "Request: … (needs Main Vendor)" sheet, so a locked
     toggle would stop being a toggle. `aria-disabled` + a guarded handler is
     the convention the other v2 screens use. */
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-disabled={disabled ? true : undefined}
      aria-label={label}
      title={title}
      data-a11="1"
      className={`fs-tg${on ? '' : ' off'}${locked ? ' lk' : ''}${flip ? ' flip' : ''}`}
      onClick={() => {
        if (disabled) return;
        onClick?.();
      }}
    />
  );
}

export default function SvV2Screen09({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [clients, setClients] = useState<{ id: string; name: string; school_code: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [doc, setDoc] = useState<FormSettingsDoc | null>(null);
  const [draft, setDraft] = useState<FormSettingField[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  /* Add custom field (prototype footer button → inline input, then confirm sheet) */
  const [addOpen, setAddOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<'text' | 'number' | 'date' | 'dropdown'>('text');
  const [newOptions, setNewOptions] = useState('');

  /* ------------------------------------------------------------ load: schools */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load form settings.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        const list = (res.data ?? []).map((c) => ({ id: c.id, name: c.name, school_code: c.school_code }));
        if (dead) return;
        setClients(list);
        setClientId(list[0]?.id ?? '');
        if (!list.length) {
          setError('GET /clients returned no schools on your account, so there is no form to configure.');
          setLoading(false);
        }
      } catch (e) {
        if (dead) return;
        setError(e instanceof Error ? e.message : 'GET /clients failed');
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  /* ------------------------------------- load: GET /clients/:id/form-settings */
  const load = useCallback(async (id: string) => {
    const token = getToken();
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    setNote(null);
    try {
      const res = await formSettingsApi.get(token, id);
      setDoc(res.data);
      setDraft(res.data.fields.map((f) => ({ ...f })));
    } catch (e) {
      setDoc(null);
      setDraft([]);
      setError(e instanceof Error ? e.message : 'GET /clients/:id/form-settings failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (clientId) void load(clientId);
  }, [clientId, load]);

  const client = useMemo(() => clients.find((c) => c.id === clientId) ?? null, [clients, clientId]);
  const dirty = useMemo(() => (doc ? !sameFields(draft, doc.fields) : false), [doc, draft]);

  /* ------------------------------------------------------------------- toggles */
  const setFlag = (key: string, flag: 'show' | 'required' | 'teacherEditable', value: boolean) => {
    setDraft((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        if (f.locked) return f; // server-owned: a locked row cannot be unlocked here
        if (flag === 'show') {
          /* Prototype/backend rule: a field that is not shown cannot be required. */
          return { ...f, show: value, required: value ? f.required : false };
        }
        return { ...f, [flag]: value };
      }),
    );
    setNote(null);
  };

  /* --------------------------------------------------------- Save changes (PATCH) */
  const save = () => {
    const token = getToken();
    if (!token || !doc || busy || !dirty) return;
    const changed = draft.filter((f, i) => {
      const o = doc.fields[i];
      return !o || o.show !== f.show || o.required !== f.required || o.teacherEditable !== f.teacherEditable;
    });
    const added = draft.filter((f) => !doc.fields.some((o) => o.key === f.key));
    onSheet(
      'Save changes',
      `${doc.clientName ?? client?.name ?? '—'} · ${changed.length + added.length} row(s) change`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await formSettingsApi.save(token, doc.clientId, draft.map(toInput));
            setDoc(res.data);
            setDraft(res.data.fields.map((f) => ({ ...f })));
            setNote(
              `Saved to the server · ${res.data.counts.total} fields (${res.data.counts.shown} shown, ` +
                `${res.data.counts.required} required, ${res.data.counts.custom} custom).`,
            );
          } catch (e) {
            setError(e instanceof Error ? e.message : 'PATCH /clients/:id/form-settings failed');
          } finally {
            setBusy(false);
          }
        })();
      },
      'Writes PATCH /clients/:clientId/form-settings with the whole field list — the server upserts it into ' +
        'form_settings.settings.fields.student, so it survives a reload. Locked rows keep their forced state ' +
        'and a field you switched off can never stay required.',
      'Save changes sent to the server.',
    );
  };

  /* ---------------------------------------------------- Reset to defaults (POST) */
  const reset = () => {
    const token = getToken();
    if (!token || !doc || busy) return;
    onSheet(
      'Reset to defaults',
      doc.clientName ?? client?.name ?? '—',
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await formSettingsApi.reset(token, doc.clientId);
            setDoc(res.data);
            setDraft(res.data.fields.map((f) => ({ ...f })));
            setNote(
              'Reset to the prototype default field set (locked rows restored, custom fields removed) — ' +
                'written to the server.',
            );
          } catch (e) {
            setError(e instanceof Error ? e.message : 'POST /clients/:id/form-settings/reset failed');
          } finally {
            setBusy(false);
          }
        })();
      },
      'Restores the prototype’s 11 default fields for this school and removes every custom field. ' +
        'This is a real write (POST /clients/:clientId/form-settings/reset) — it cannot be undone from here.',
      'Reset to defaults written to the server.',
    );
  };

  /* ------------------------------------------- Remove a custom field (DELETE) */
  const removeCustom = (f: FormSettingField) => {
    const token = getToken();
    if (!token || !doc || busy) return;
    if (!f.custom) {
      setError(`"${f.label}" is a fixed form column — switch Show off instead of deleting it (server returns 409).`);
      return;
    }
    if (!doc.fields.some((o) => o.key === f.key)) {
      setError(`"${f.label}" is not saved on the server yet — remove it from the form and save.`);
      return;
    }
    onSheet(
      'Remove custom field',
      `${f.label} (${f.key})`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await formSettingsApi.removeCustom(token, doc.clientId, f.key);
            setDoc({ ...res.data });
            setDraft(res.data.fields.map((x) => ({ ...x })));
            setNote(`Removed "${res.data.removed?.label ?? f.label}" — written to the server.`);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'DELETE /clients/:id/form-settings/custom/:fieldId failed');
          } finally {
            setBusy(false);
          }
        })();
      },
      'Deletes this custom field for this school right away (DELETE /clients/:clientId/form-settings/custom/' +
        `${f.key}). Fixed columns cannot be deleted — the server answers 409.`,
      'Custom field removed on the server.',
    );
  };

  /* ------------------------------------------------------- Add custom field flow */
  const addCustom = () => {
    const label = newLabel.trim();
    if (!label) {
      setError('Give the new field a name (for example "House colour").');
      return;
    }
    const key = label
      .replace(/[^A-Za-z0-9 _]/g, ' ')
      .trim()
      .split(/[\s_]+/)
      .filter(Boolean)
      .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
      .join('');
    if (!KEY_RE.test(key)) {
      setError('That name cannot become a field key — use letters, digits and spaces.');
      return;
    }
    if (draft.some((f) => f.key === key)) {
      setError(`A field with the key "${key}" already exists in this form.`);
      return;
    }
    const options =
      newType === 'dropdown'
        ? newOptions
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [];
    if (newType === 'dropdown' && !options.length) {
      setError('A dropdown field needs at least one option (comma separated) — the server rejects it otherwise.');
      return;
    }
    const next: FormSettingField = {
      key,
      label,
      type: newType,
      show: true,
      required: false,
      locked: false,
      teacherEditable: true,
      custom: true,
      sensitive: false,
      hint: newType === 'dropdown' ? `Dropdown · ${options.join(', ')}` : `${TYPE_LABEL[newType]} · added by you`,
      options,
      order: draft.length,
    };
    onSheet(
      'Add custom field',
      `${label} · ${TYPE_LABEL[newType]}`,
      () => {
        setDraft((prev) => [...prev, next]);
        setAddOpen(false);
        setNewLabel('');
        setNewOptions('');
        setNewType('text');
        setNote(`"${label}" added to the form in this browser. Press Save changes to write it to the server.`);
      },
      `Adds one custom field (key "${key}", ${TYPE_LABEL[newType]}) to the form. It is not on the server until you ` +
        'press Save changes (PATCH /clients/:clientId/form-settings).',
      `"${label}" added — press Save changes to store it.`,
    );
  };

  /* ------------------------------------------------------------------ preview */
  const preview = useMemo(() => draft.filter((f) => f.show), [draft]);

  const fieldCount = draft.length;
  const shownCount = draft.filter((f) => f.show).length;
  const requiredCount = draft.filter((f) => f.required).length;

  return (
    <div>
      <div className="fs-headbar">
        <button
          type="button"
          className="fs-back"
          data-a11="1"
          aria-label="Back to project"
          title="Back to project workspace"
          onClick={() => onNav('p-projects')}
        >
          <Icon name="arrowLeft" size={18} />
        </button>
        <div className="fs-headmain">
          <div className="fs-title">Form settings</div>
          <div className="fs-sub">
            {client
              ? `${client.name}${client.school_code ? ' · ' + client.school_code : ''} · what teachers and the app collect`
              : 'Pick a school to see which fields its data form asks'}
          </div>
        </div>
        <div className="fs-headacts">
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-disabled={busy || !doc ? true : undefined}
            onClick={reset}
          >
            Reset to defaults
          </button>
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled={busy || !doc || !dirty ? true : undefined}
            title={dirty ? 'Write this form to the server' : 'Nothing changed yet'}
            onClick={save}
          >
            <Icon name="check" size={16} />
            Save changes
          </button>
        </div>
      </div>

      {/* School picker — GET /clients (the vendor's own schools) */}
      <div className="a11-bar" style={{ marginTop: 12 }}>
        <select aria-label="School" value={clientId} onChange={(e) => setClientId(e.target.value)} style={{ minWidth: 240 }}>
          {clients.length === 0 && <option value="">No schools on this account</option>}
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.school_code ? ` · ${c.school_code}` : ''}
            </option>
          ))}
        </select>
        <span className="chip">
          {fieldCount} fields
        </span>
        <span className="chip info">{shownCount} shown</span>
        <span className="chip success">{requiredCount} required</span>
        <span className="chip">{draft.filter((f) => f.custom).length} custom</span>
        {doc?.source === 'prototype-defaults' && (
          <span className="chip warn" title="GET returned source:prototype-defaults — nothing saved for this school yet">
            Defaults · not saved for this school yet
          </span>
        )}
        {dirty && <span className="chip warn">Unsaved changes</span>}
        {busy && <span className="chip info">Working…</span>}
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {note && !error && (
        <div className="banner" style={{ marginTop: 12 }}>
          <Icon name="check" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}

      <div className="fs-wrap" style={{ marginTop: 18 }}>
        <section className="card" aria-label="Form settings fields">
          <div className="fs-row fs-head lbl">
            <span>Field</span>
            <span>Show</span>
            <span>Required</span>
            <span>Teacher can edit</span>
          </div>

          {loading && (
            <div className="fs-row" style={{ gridTemplateColumns: '1fr' }}>
              <span className="cell-sub">Loading form settings…</span>
            </div>
          )}

          {!loading &&
            draft.map((f) => {
              const savedOnServer = !!doc?.fields.some((o) => o.key === f.key);
              /* Prototype proto:112-120 — the Blood group row is tinted #F7F8FF and
                 its Required toggle carries `.flip` (a pulsing off<->on loop). */
              const hot = f.key === 'bloodGroup';
              return (
                <div className={`fs-row${hot ? ' fs-hot' : ''}`} key={f.key}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {f.label}
                      {f.sensitive && <span className="chip warn">Sensitive</span>}
                      {f.custom && <span className="chip info">Custom</span>}
                      {f.custom && !savedOnServer && <span className="chip warn">Not saved yet</span>}
                    </div>
                    <div className="hint">
                      {f.hint ?? `${TYPE_LABEL[f.type] ?? f.type} · key ${f.key}`}
                    </div>
                  </div>

                  <Toggle
                    on={f.show}
                    locked={f.locked}
                    disabled={f.locked || busy}
                    label={`${f.label}: show in the form`}
                    title={f.locked ? 'Locked by the prototype — this row cannot be switched off' : undefined}
                    onClick={() => setFlag(f.key, 'show', !f.show)}
                  />
                  <Toggle
                    on={f.required}
                    locked={f.locked}
                    flip={hot}
                    disabled={f.locked || busy || !f.show}
                    label={`${f.label}: required`}
                    title={!f.show ? 'A field that is not shown cannot be required' : f.locked ? 'Locked by the prototype' : undefined}
                    onClick={() => setFlag(f.key, 'required', !f.required)}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Toggle
                      on={f.teacherEditable}
                      locked={f.locked}
                      disabled={f.locked || busy || f.sensitive}
                      label={`${f.label}: teacher can edit`}
                      title={
                        f.locked
                          ? 'Protected — never editable by a teacher'
                          : f.sensitive
                            ? 'Sensitive field — never exposed to teachers or staff'
                            : undefined
                      }
                      onClick={() => setFlag(f.key, 'teacherEditable', !f.teacherEditable)}
                    />
                    {f.locked && <span className="chip">Protected</span>}
                    {f.custom && savedOnServer && (
                      <button
                        type="button"
                        className="fs-del"
                        data-a11="1"
                        aria-label={`Remove custom field ${f.label}`}
                        title="Remove this custom field (DELETE /form-settings/custom/:fieldId)"
                        aria-disabled={busy ? true : undefined}
                        onClick={() => !busy && removeCustom(f)}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {/* Footer — prototype "Add custom field" + "Text, number, date or dropdown" */}
          <div className="fs-foot">
            {!addOpen ? (
              <>
                <button type="button" className="btn btn-outline" data-a11="1" aria-disabled={busy || !doc ? true : undefined} onClick={() => !busy && doc && setAddOpen(true)}>
                  <Icon name="plus" size={16} />
                  Add custom field
                </button>
                <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>Text, number, date or dropdown</span>
              </>
            ) : (
              <div className="fs-add">
                <div className="field">
                  <label htmlFor="fs-new-label">Field name</label>
                  <input
                    id="fs-new-label"
                    value={newLabel}
                    maxLength={80}
                    placeholder="e.g. House colour"
                    onChange={(e) => {
                      setNewLabel(e.target.value);
                      setError(null);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="fs-new-type">Type</label>
                  <select id="fs-new-type" value={newType} onChange={(e) => setNewType(e.target.value as typeof newType)}>
                    {NEW_TYPES.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                {newType === 'dropdown' && (
                  <div className="field">
                    <label htmlFor="fs-new-options">Options (comma separated)</label>
                    <input
                      id="fs-new-options"
                      value={newOptions}
                      placeholder="Red, Blue, Green"
                      onChange={(e) => setNewOptions(e.target.value)}
                    />
                  </div>
                )}
                <div className="fs-add-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    onClick={() => {
                      setAddOpen(false);
                      setNewLabel('');
                      setNewOptions('');
                      setNewType('text');
                    }}
                  >
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" data-a11="1" onClick={addCustom}>
                    <Icon name="plus" size={16} />
                    Add to form
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* aside — prototype "Live preview · Teacher app" */}
        <aside className="fs-aside" aria-label="Live preview of the teacher app form">
          <div className="lbl" style={{ alignSelf: 'flex-start' }}>Live preview · Teacher app</div>
          <div className="fs-phone">
            <div className="fs-phone-in">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="fs-ph-ic">
                  <Icon name="arrowLeft" size={14} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '-.2px' }}>Add student</div>
                  <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Preview · nothing is saved</div>
                </div>
              </div>

              {preview.map((f) => (
                <div className="fs-pf" key={f.key}>
                  {f.label}
                  {f.required ? (
                    <span className={f.key === 'bloodGroup' ? 'fs-star' : undefined} style={{ color: 'var(--error)' }}>
                      {' '}*
                    </span>
                  ) : null}
                  <div className={`fs-pi${f.locked ? ' ro' : ''}`}>
                    {f.locked ? (
                      <>
                        <span className="sv-mono">—</span>
                        <Icon name="shield" size={13} />
                      </>
                    ) : f.type === 'dropdown' ? (
                      <span style={{ color: 'var(--on-surface-variant)' }}>Select</span>
                    ) : (
                      <span style={{ color: 'var(--on-surface-variant)' }}>—</span>
                    )}
                  </div>
                </div>
              ))}

              {preview.length === 0 && (
                <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                  Every field is switched off — the teacher app form would ask nothing.
                </div>
              )}

              <div className="fs-savebtn">Save student</div>
            </div>
          </div>
          <div className="hint" style={{ lineHeight: 1.5, textAlign: 'center', maxWidth: 320 }}>
            Changes apply to new entries. Classes already verified and locked need a change request.
          </div>
          <div className="sv2-note" style={{ textAlign: 'left', maxWidth: 320 }}>
            Preview shows the fields you switched on, with required marked <b>*</b> — no student data is invented
            here. Saving needs vendor scope (<code>@RequireScope(&apos;vendor&apos;)</code>), so any login of this vendor —
            vendor_admin <i>or</i> vendor_staff — can save. Owner decision if this must be admin-only.
          </div>
        </aside>
      </div>
    </div>
  );
}
