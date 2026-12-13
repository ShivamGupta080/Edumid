'use client';

/**
 * Design & Proof Studio — faithful React port of the prototype's embedded
 * module `PR_studioInit` / `PR_screenStudio` (principal_app_prototype.html,
 * lines 1911–2496). Same class names as the verbatim m3_principal.css.
 *
 * BUSINESS RULES PRESERVED 1:1 with the module's own header contract:
 *   - NO default design: a student not matching EXACTLY ONE rule = Unassigned.
 *   - Overlapping rules = Conflict, NEVER silently prioritized.
 *   - A rule is single-field: one design + one Form Setting field + operator + values.
 *   - Lock gate = objective pre-conditions AND the Principal's three confirmations.
 *   - A locked project is immutable; revisions go through a change request.
 *
 * DATA CONTRACT — the allocation engine runs on the REAL school roster from
 * /school/students (principal-data). The prototype's 12 illustrative demo
 * students are deliberately NOT used: the roster is real, so a field the
 * backend does not carry (house / transport / route / club) simply has no value
 * and a rule on it matches nobody — which the engine reports honestly. Card
 * volumes are per-student counts derived from the roster, never the prototype's
 * "2,140 cards" style figures.
 *
 * The studio is a VIEW + client-side configuration state machine. It never
 * grants authority — saving/locking is re-authorised server-side in production.
 */

import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { usePrincipal, usePrincipalData, type Student } from './principal-data';
import type { StudioStep } from './console-context';

/* ---------- design library + field registry (PR_studioInit, lines 1932/1958) ---- */

type Design = { id: string; name: string; cat: string; desc: string; color: string };

const DESIGNS: Design[] = [
  { id: 'dora', name: 'Doraemon Fun', cat: 'Cartoon', desc: 'Playful illustrated identity for early years', color: '#4389ed' },
  { id: 'blue', name: 'Classic Blue', cat: 'Standard', desc: 'Clean geometric school identity', color: '#315efb' },
  { id: 'pink', name: 'Pink Elegance', cat: 'Premium', desc: 'Soft pink contemporary layout', color: '#df7ca5' },
  { id: 'green', name: 'Eco Green', cat: 'Standard', desc: 'Fresh green identity design', color: '#219b79' },
  { id: 'gold', name: 'Royal Gold', cat: 'Premium', desc: 'Premium gold accent card', color: '#bd8b32' },
];

/** The Form Setting fields a single-field rule may key on (PR_STUDIO_FIELDS). */
const FIELDS: Record<string, string[]> = {
  Class: ['PG', 'LKG', 'UKG', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'],
  Gender: ['Male', 'Female'],
  House: ['Blue', 'Red', 'Green', 'Yellow'],
  'Transport Type': ['School Bus', 'Private', 'Walk-in'],
  Route: ['Route 1', 'Route 2', 'Route 3'],
  'Club Name': ['Science Club', 'Sports Club', 'Music Club'],
};

const OPS: { id: string; label: string }[] = [
  { id: 'in', label: 'Is one of' },
  { id: 'eq', label: 'Is equal to' },
  { id: 'neq', label: 'Is not equal to' },
  { id: 'has', label: 'Has any value' },
  { id: 'empty', label: 'Is empty' },
];
const opLabel = (o: string) => OPS.find((x) => x.id === o)?.label ?? o;

/* ---------- the studio state machine (PR_studioInit, line 1923) ---------- */

type Rule = { id: number; design: string; field: string; op: string; values: string[] };
type ChangeReq = { id: number; type: string; reason: string; scope: string; status: string };

type StudioState = {
  step: StudioStep;
  project: string;
  designs: (Design & { sel: boolean })[];
  rules: Rule[];
  ruleSeq: number;
  draft: { design: string; field: string; op: string; values: string[] };
  proofIdx: number;
  proofQ: string;
  reviewed: Record<string, boolean>;
  confirm: { source: boolean; photos: boolean; layout: boolean };
  locked: boolean;
  version: number;
  requests: ChangeReq[];
  reqSeq: number;
};

function initStudio(): StudioState {
  return {
    step: 'projects',
    project: '',
    designs: DESIGNS.map((d) => ({ ...d, sel: false })),
    rules: [],
    ruleSeq: 1,
    draft: { design: '', field: 'Class', op: 'in', values: [] },
    proofIdx: 0,
    proofQ: '',
    reviewed: {},
    confirm: { source: false, photos: false, layout: false },
    locked: false,
    version: 0,
    requests: [],
    reqSeq: 1,
  };
}

/* ---------- rule engine (PR_ruleMatch / PR_alloc, lines 1966–1982) ---------- */

/** One Form Setting field of a roster student. Absent backend data → undefined. */
function stuField(s: Student, f: string): string | undefined {
  switch (f) {
    case 'Class':
      return s.className ?? undefined;
    case 'Gender':
      return s.gender ?? undefined;
    case 'House':
    case 'Transport Type':
    case 'Route':
    case 'Club Name':
      return undefined; // not carried by the school_admin roster endpoint yet
    default:
      return undefined;
  }
}

function ruleMatch(s: Student, r: Rule): boolean {
  const v = stuField(s, r.field);
  if (r.op === 'has') return v != null && String(v).trim() !== '';
  if (r.op === 'empty') return v == null || String(v).trim() === '';
  if (r.op === 'neq') return r.values.length === 1 && v !== r.values[0];
  if (r.op === 'eq') return r.values.length === 1 && v === r.values[0];
  return r.op === 'in' && r.values.indexOf(v as string) >= 0;
}

type Alloc = { conflict: boolean; design: string | null; source: string };

/** The core allocation rule: 0 matches = Unassigned, 1 = Allocated, 2+ = Conflict. */
function alloc(s: Student, rules: Rule[]): Alloc {
  const ms = rules.filter((r) => ruleMatch(s, r));
  if (ms.length > 1) return { conflict: true, design: null, source: 'Conflict' };
  if (ms.length === 1) return { conflict: false, design: ms[0].design, source: 'Rule' };
  return { conflict: false, design: null, source: 'Unassigned' };
}

const designName = (id: string | null) => DESIGNS.find((d) => d.id === id)?.name ?? 'Unassigned';

/* ---------- small presentational helpers ---------- */

function Pill({ text, kind }: { text: string; kind?: string }) {
  return (
    <span className={`pill ${kind ?? ''}`}>
      <span className="dot" />
      {text}
    </span>
  );
}

function SubHead({ icon, title, right }: { icon: string; title: string; right?: React.ReactNode }) {
  return (
    <div className="list-item">
      <div className="li-lead">
        <Icon name={icon} />
      </div>
      <div className="li-body">
        <div className="title-medium">{title}</div>
      </div>
      {right}
    </div>
  );
}

function CardMock({ d, back }: { d?: Design; back?: boolean }) {
  if (!d) return null;
  if (back) {
    return (
      <div className="id-mock back">
        <div className="id-lines">
          <i /><i /><i /><i />
        </div>
        <div className="id-qr" style={{ borderColor: d.color }} />
      </div>
    );
  }
  return (
    <div className="id-mock">
      <div className="id-band" style={{ background: d.color }}>{d.name.toUpperCase()}</div>
      <div className="id-photo" />
      <div className="id-lines">
        <i /><i /><i />
      </div>
    </div>
  );
}

function IdPreview({ d }: { d?: Design }) {
  if (!d) return null;
  return (
    <div className="id-pair">
      <CardMock d={d} />
      <CardMock d={d} back />
    </div>
  );
}

/** The studio's own progress stepper (PR_stuSteps, line 1987). */
function Steps({ step }: { step: StudioStep }) {
  const steps: [StudioStep, string][] = [
    ['projects', 'Project'],
    ['designs', 'Designs'],
    ['instances', 'Instances'],
    ['rules', 'Assign'],
    ['allocation', 'Allocate'],
    ['validation', 'Validate'],
    ['proofs', 'Proofs'],
    ['approval', 'Approve'],
  ];
  const idx = steps.findIndex((s) => s[0] === step);
  return (
    <div className="step-ind" role="list" aria-label="Studio progress">
      {steps.map(([k, label], i) => {
        const st = i < idx ? 'done' : i === idx ? 'cur' : 'todo';
        return (
          <div className={`step ${st}`} role="listitem" key={k}>
            <span className="step-num">{i + 1}</span>
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The full stage sub-nav incl. the post-lock stages (PR_stuSubNav, line 1995). */
function SubNav({ step, go }: { step: StudioStep; go: (s: StudioStep) => void }) {
  const items: [StudioStep, string][] = [
    ['projects', 'Project'],
    ['designs', 'Design library'],
    ['instances', 'Instances (W-06)'],
    ['rules', 'Assignments'],
    ['allocation', 'Allocation'],
    ['validation', 'Validation'],
    ['proofs', 'Proofs'],
    ['approval', 'Approve & lock'],
    ['changes', 'Change requests'],
    ['history', 'Version history'],
  ];
  return (
    <div className="stack horiz wrap gap-8" style={{ margin: '0 0 14px' }}>
      {items.map(([k, label]) => (
        <button key={k} className={`chip${step === k ? ' active' : ''}`} onClick={() => go(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function NavFooter({
  back,
  next,
  onBack,
  onNext,
}: {
  back: string;
  next: string;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="stack horiz gap-8" style={{ marginTop: 14 }}>
      <button className="btn tonal" onClick={onBack}>{back}</button>
      <button className="btn filled" onClick={onNext}>{next}</button>
    </div>
  );
}

/* ---------- the screen ---------- */

export function Studio() {
  const data = usePrincipalData();
  const { studioStep, setStudioStep } = usePrincipal();
  const [S, setS] = useState<StudioState>(initStudio);
  const [crType, setCrType] = useState('Design layout or artwork');
  const [crReason, setCrReason] = useState('');

  const students = data?.students ?? [];
  const rosterReady = !!data; // data fetched (even if the roster is empty)

  // Locked projects are immutable — designs/rules edits are refused (line 2426).
  const go = (step: StudioStep) => {
    if (S.locked && (step === 'designs' || step === 'rules')) {
      setS((x) => ({ ...x })); // no-op; message only
      setCrReason('');
      setMsg('Locked project — submit a change request');
      return;
    }
    setS((x) => ({ ...x, step }));
    setStudioStep(step);
  };

  const [msg, setMsg] = useState('');
  const say = (m: string) => setMsg(m);

  const selected = S.designs.filter((d) => d.sel);
  const allocAll = useMemo(
    () => students.map((s) => ({ s, a: alloc(s, S.rules) })),
    [students, S.rules],
  );

  /* ---- lock gate (PR_stuLockGate, line 2012) — objective AND confirmations ---- */
  const gate = useMemo(() => {
    const conflicts = allocAll.some((x) => x.a.conflict);
    const unassigned = allocAll.some((x) => !x.a.conflict && !x.a.design);
    const exact = allocAll.every(
      (x) => !x.a.conflict && !!x.a.design && selected.some((d) => d.id === x.a.design),
    );
    const rulesValid = S.rules.length > 0 && S.rules.every((r) => selected.some((d) => d.id === r.design));
    const pre: [string, boolean][] = [
      ['At least one design selected', selected.length > 0],
      ['At least one assignment rule saved', S.rules.length > 0],
      ['Every student has exactly one selected design', exact],
      ['No student allocation conflicts', !conflicts],
      ['No unassigned students', !unassigned],
      ['Every rule points to a selected design', rulesValid],
      ['Confirms source data & Form Settings', S.confirm.source],
      ['Confirms student photos', S.confirm.photos],
      ['Confirms front/back layout', S.confirm.layout],
    ];
    const allOk = pre.every((p) => p[1]);
    return { pre, allOk, unmet: pre.filter((p) => !p[1]), conflicts, unassigned };
  }, [allocAll, selected, S.rules, S.confirm]);

  /* ---- actions (PR_studioAction, line 2406) ---- */
  const selectProject = (name: string) => {
    if (S.locked) return say('Locked project — submit a change request');
    setS((x) => ({ ...x, project: name, step: 'designs' }));
    setStudioStep('designs');
    say(`Project · ${name}`);
  };

  const toggleDesign = (id: string) => {
    if (S.locked) return say('Locked project — submit a change request');
    setS((x) => {
      const designs = x.designs.map((d) => (d.id === id ? { ...d, sel: !d.sel } : d));
      const turned = designs.find((d) => d.id === id)!;
      let rules = x.rules;
      let note = turned.sel ? 'Design selected' : '';
      if (!turned.sel) {
        // cascade: drop rules targeting this design (line 2436)
        const before = rules.length;
        rules = rules.filter((r) => r.design !== id);
        if (rules.length < before) note = `Design removed · ${before - rules.length} linked rule(s) removed`;
      }
      const sel2 = designs.filter((d) => d.sel);
      const draft = x.draft.design && sel2.some((d) => d.id === x.draft.design)
        ? x.draft
        : { ...x.draft, design: sel2[0]?.id ?? '' };
      return { ...x, designs, rules, draft };
    });
  };

  const saveRule = () => {
    if (S.locked) return say('Locked project — submit a change request');
    const r: Rule = { id: S.ruleSeq, design: S.draft.design, field: S.draft.field, op: S.draft.op, values: [...S.draft.values] };
    if (!r.design || !selected.some((x) => x.id === r.design)) return say('Select a project design first');
    if (['has', 'empty'].indexOf(r.op) < 0 && !r.values.length) return say('Select at least one value');
    if (['eq', 'neq'].indexOf(r.op) >= 0 && r.values.length !== 1) return say('This operator needs exactly one value');
    // Overlap = conflict, refused — never silently prioritized (line 2459).
    const overlap = students.filter((s) => ruleMatch(s, r) && S.rules.some((x) => ruleMatch(s, x)));
    if (overlap.length) return say(`Conflict: ${overlap.length} student(s) already match another rule`);
    setS((x) => ({
      ...x,
      rules: [...x.rules, { ...r, id: x.ruleSeq }],
      ruleSeq: x.ruleSeq + 1,
      draft: { ...x.draft, values: [] },
    }));
    say('Assignment saved');
  };

  const delRule = (id: number) => {
    if (S.locked) return say('Locked project — submit a change request');
    setS((x) => ({ ...x, rules: x.rules.filter((r) => r.id !== id) }));
    say('Assignment removed');
  };

  const submitCr = () => {
    const reason = crReason.trim();
    if (!reason) return say('Enter the reason for this change request');
    setS((x) => ({
      ...x,
      requests: [
        ...x.requests,
        { id: x.reqSeq, type: crType, reason, scope: 'Entire project', status: 'Pending PM review' },
      ],
      reqSeq: x.reqSeq + 1,
    }));
    setCrReason('');
    say('Change request submitted');
  };

  const setDraft = (patch: Partial<StudioState['draft']>) =>
    setS((x) => ({ ...x, draft: { ...x.draft, ...patch } }));

  const body = (() => {
    switch (S.step) {
      case 'projects':
        return <ScreenProjects S={S} students={students} rosterReady={rosterReady} onSelect={selectProject} />;
      case 'designs':
        return <ScreenDesigns S={S} onToggle={toggleDesign} go={go} />;
      case 'instances':
        return <ScreenInstances S={S} allocAll={allocAll} go={go} />;
      case 'rules':
        return (
          <ScreenRules
            S={S}
            selected={selected}
            students={students}
            onDraft={setDraft}
            onSave={saveRule}
            onDel={delRule}
            go={go}
          />
        );
      case 'allocation':
        return <ScreenAllocation allocAll={allocAll} rosterReady={rosterReady} go={go} />;
      case 'validation':
        return <ScreenValidation S={S} selected={selected} allocAll={allocAll} go={go} />;
      case 'proofs':
        return <ScreenProofs S={S} students={students} setS={setS} go={go} />;
      case 'approval':
        return (
          <ScreenApproval
            S={S}
            gate={gate}
            onConfirm={(k) => setS((x) => ({ ...x, confirm: { ...x.confirm, [k]: !x.confirm[k] } }))}
            onLock={() => {
              if (!gate.allOk || S.locked) return say('Lock unavailable — complete all requirements first');
              setS((x) => ({ ...x, locked: true, version: x.version + 1 }));
              say(`Project proof locked · v${S.version + 1}.0`);
            }}
            go={go}
          />
        );
      case 'changes':
        return (
          <ScreenChanges
            S={S}
            crType={crType}
            setCrType={setCrType}
            crReason={crReason}
            setCrReason={setCrReason}
            onSubmit={submitCr}
            go={go}
          />
        );
      case 'history':
        return <ScreenHistory S={S} go={go} />;
      default:
        return null;
    }
  })();

  return (
    <section className="screen" data-screen="studio">
      <div className="content">
        <div className="screen-head">
          <h2 className="headline-small sh-title" style={{ margin: 0 }}>Design &amp; Proof Studio</h2>
          <Pill text={S.locked ? `Locked · v${S.version}.0` : 'Draft'} kind="ok" />
        </div>
        <p className="body-medium t-muted" style={{ margin: '0 0 12px' }}>
          Configure ID-card designs, assign them by Form Setting data, review proofs and approve one
          authoritative project version.
        </p>
        <Steps step={S.step} />
        <SubNav step={S.step} go={go} />
        {body}
      </div>
      {msg ? <Snackbar text={msg} onDone={() => setMsg('')} /> : null}
    </section>
  );
}

/* ---------- Snackbar (the prototype's snackbar(), incl. a "View cart" style action) ---- */

export function Snackbar({
  text,
  actionLabel,
  onAction,
  onDone,
}: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  onDone: () => void;
}) {
  return (
    <div className="pr-snackbar" role="status">
      <span className="pr-snack-text">{text}</span>
      {actionLabel ? (
        <button
          className="pr-snack-act"
          onClick={() => {
            onAction?.();
            onDone();
          }}
        >
          {actionLabel}
        </button>
      ) : null}
      <button className="pr-snack-close" aria-label="Dismiss" onClick={onDone}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}

/* ================= Stage: Project selection (PR_stuScreenProjects) ================= */

function ScreenProjects({
  S,
  students,
  rosterReady,
  onSelect,
}: {
  S: StudioState;
  students: Student[];
  rosterReady: boolean;
  onSelect: (name: string) => void;
}) {
  // The three studio projects are the product's own configuration catalog
  // (name + scope + status). Card VOLUME is derived from the real roster, so a
  // project whose scope this school does not serve honest-empties instead of
  // showing the prototype's "2,140 cards" style figures.
  const projects = [
    { id: 'p-annual', name: 'Annual ID Card 2026–27', scope: 'All campuses · Students', status: 'In review', due: '15 Dec 2026' },
    { id: 'p-adm', name: 'New Admission Batch 2026', scope: 'Selected campuses · New joiners', status: 'Draft', due: '30 Nov 2026' },
    { id: 'p-staff', name: 'Staff Identity Cards 2026', scope: 'All campuses · Staff', status: 'Proofing', due: '10 Dec 2026' },
  ];
  return (
    <div className="stack gap-12">
      {projects.map((p) => {
        const sel = p.name === S.project;
        // designs = the designs actually selected for this configuration (live),
        // cards = the real roster size (only meaningful for the student scopes).
        const cards = p.id === 'p-staff' ? null : rosterReady ? students.length : null;
        return (
          <div key={p.id} className={`card flat${sel ? ' selected' : ''}`} style={{ borderColor: sel ? 'var(--md-primary)' : undefined }}>
            <div className="title-medium" style={{ margin: '0 0 4px' }}>
              {p.name} {sel ? <span className="pill ok">Selected</span> : null}
            </div>
            <div className="body-small t-muted" style={{ margin: '0 0 10px' }}>{p.scope}</div>
            <div className="stack horiz wrap gap-8" style={{ margin: '0 0 12px' }}>
              <span className="chip">{S.designs.filter((d) => d.sel).length} designs</span>
              <span className="chip">{p.status}</span>
              <span className="chip">Due {p.due}</span>
            </div>
            <div className="body-small t-muted" style={{ margin: '0 0 12px' }}>
              Estimated volume · {cards === null ? '—' : `${cards} cards`}
              {cards === null ? ' (no staff-card volume endpoint)' : ''}
            </div>
            <div className="stack horiz gap-8">
              <button className={`btn${sel ? ' filled' : ' tonal'}`} onClick={() => onSelect(p.name)}>
                {sel ? 'Continue to designs →' : 'Select project'}
              </button>
            </div>
          </div>
        );
      })}
      <p className="body-small t-muted" style={{ margin: '4px 0 0' }}>
        Select the project you want to design, assign and approve. Each project keeps its own
        designs, assignment rules and locked versions.
      </p>
    </div>
  );
}

/* ================= Stage: Design library (PR_stuScreenDesigns) ================= */

function ScreenDesigns({
  S,
  onToggle,
  go,
}: {
  S: StudioState;
  onToggle: (id: string) => void;
  go: (s: StudioStep) => void;
}) {
  const sel = S.designs.filter((d) => d.sel);
  return (
    <>
      <div className="card flat">
        <SubHead icon="palette" title="Design library" right={<Pill text={`${sel.length} selected`} kind="ok" />} />
        <p className="body-small t-muted" style={{ margin: '0 0 12px', padding: '0 16px' }}>
          Project · <b>{S.project || '—'}</b>. There is no default design. A student who does not
          match exactly one assignment remains <b>Unassigned</b> and must be resolved before approval.
        </p>
      </div>
      <div className="studio-grid">
        {S.designs.map((d) => (
          <div key={d.id} className={`card flat${d.sel ? ' selected' : ''}`} style={{ borderColor: d.sel ? 'var(--md-primary)' : undefined }}>
            <IdPreview d={d} />
            <div className="title-medium" style={{ margin: '10px 0 2px' }}>
              {d.name} <span className="pill">{d.cat}</span>
            </div>
            <div className="body-small t-muted" style={{ margin: '0 0 10px' }}>{d.desc}</div>
            <div className="stack horiz gap-8">
              <button className={`btn ${d.sel ? 'tonal' : 'filled'}`} onClick={() => onToggle(d.id)}>
                {d.sel ? '✓ Selected' : 'Select'}
              </button>
            </div>
          </div>
        ))}
      </div>
      <NavFooter back="← Projects" next="Continue to instances →" onBack={() => go('projects')} onNext={() => go('instances')} />
    </>
  );
}

/* ================= Stage: W-06 Project instances (PR_stuScreenInstances) ================= */

const FIELD_REG: { id: string; label: string; aliases: string[]; sens: boolean }[] = [
  { id: 'student_name', label: 'Student Name', aliases: ['name', 'studentName', 'full_name'], sens: false },
  { id: 'class_section', label: 'Class & Section', aliases: ['class', 'cls', 'section'], sens: false },
  { id: 'gender', label: 'Gender', aliases: ['sex'], sens: false },
  { id: 'house', label: 'House', aliases: ['house_name', 'house_color'], sens: false },
  { id: 'photo', label: 'Photo', aliases: ['student_photo', 'image'], sens: false },
  { id: 'qr', label: 'QR Code', aliases: ['qrcode', 'qr_token'], sens: false },
  { id: 'blood_group', label: 'Blood Group', aliases: ['bloodgroup'], sens: true },
  { id: 'roll_no', label: 'Roll No', aliases: ['rollno', 'roll'], sens: false },
  { id: 'valid_till', label: 'Valid Till', aliases: ['expiry', 'valid_upto'], sens: false },
  { id: 'school_code', label: 'School Code', aliases: ['campus_code'], sens: false },
];
const designFields = (idx: number) => {
  const core = ['student_name', 'class_section', 'photo', 'qr'];
  const extras = [
    ['gender', 'house'],
    ['blood_group', 'roll_no'],
    ['gender', 'roll_no'],
    ['house', 'valid_till'],
    ['gender', 'house', 'school_code'],
  ];
  return core.concat(extras[idx % extras.length]);
};
function compat(idx: number) {
  const fs = designFields(idx);
  let ready = 0, review = 0, blocked = 0;
  fs.forEach((fid) => {
    const f = FIELD_REG.find((x) => x.id === fid);
    if (!f) return void blocked++;
    if (f.sens) return void review++;
    ready++;
  });
  return { grade: blocked > 0 ? 'Blocked' : review > 0 ? 'Review' : 'Ready', ready, review, blocked };
}
function mappingReview(idx: number) {
  return designFields(idx).map((fid) => {
    const f = FIELD_REG.find((x) => x.id === fid);
    if (!f) return { label: fid, field_id: fid, status: 'Manual', conf: 60, sens: false, alias: '—' };
    const conf = f.sens ? 82 : f.aliases.length > 1 ? 96 : 100;
    const status = f.sens ? 'Review' : f.aliases.length > 1 ? 'Alias' : 'Auto';
    return { label: f.label, field_id: f.id, status, conf, sens: f.sens, alias: f.aliases.join(' / ') };
  });
}

function ScreenInstances({
  S,
  allocAll,
  go,
}: {
  S: StudioState;
  allocAll: { s: Student; a: Alloc }[];
  go: (s: StudioStep) => void;
}) {
  const sel = S.designs.filter((d) => d.sel);
  if (!sel.length) {
    return (
      <div className="card flat">
        <div className="empty-state" style={{ padding: '28px 16px' }}>
          <div className="es-ic"><Icon name="clipboard" /></div>
          <h3>No instances yet</h3>
          <p>Select designs in the library to create W-06 project instances.</p>
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="conn-banner" style={{ marginBottom: 14 }}>
        <Icon name="info" />
        <div>
          <b>W-06 · Project Instances (Layer 2)</b> — each instance is an independent snapshot of a
          master revision, with its own mappings, rules and proof. One design per student, no default.
        </div>
      </div>
      <div className="stack gap-12">
        {sel.map((d, idx) => {
          const assigned = allocAll.filter((x) => x.a.design === d.id).length;
          const conflicts = allocAll.filter((x) => x.a.conflict).length;
          const unassigned = allocAll.filter((x) => !x.a.conflict && !x.a.design).length;
          const rulesFor = S.rules.filter((r) => r.design === d.id).length;
          const status = S.locked ? 'Locked' : rulesFor > 0 ? 'Proof Pending' : 'Draft';
          const tone = status === 'Locked' ? 'ok' : status === 'Proof Pending' ? 'warn' : '';
          const cp = compat(idx);
          const ctone = cp.grade === 'Ready' ? 'ok' : cp.grade === 'Review' ? 'warn' : 'err';
          const map = mappingReview(idx);
          return (
            <div className="card flat" key={d.id}>
              <div className="stack horiz wrap gap-8" style={{ marginBottom: 4, padding: '0 16px' }}>
                <span className="title-medium">{`INST-0${idx + 1}`} · {d.name}</span>
                <Pill text={status} kind={tone} />
                <Pill text={`Compat ${cp.grade}`} kind={ctone} />
              </div>
              <div className="stack horiz wrap gap-8" style={{ margin: '8px 16px' }}>
                <span className="chip">Master · {d.name} · rev {idx + 1}</span>
                <span className="chip">→ Instance INST-0{idx + 1} · r{idx + 1}</span>
                <span className="chip">→ {status}</span>
              </div>
              <div className="stat-grid" style={{ margin: '0 16px' }}>
                <div className="stat-card"><div className="st-ic"><Icon name="groups" /></div><div className="st-val">{assigned}</div><div className="st-label">Assigned</div></div>
                <div className="stat-card"><div className="st-ic"><Icon name="helpCircle" /></div><div className="st-val">{unassigned}</div><div className="st-label">Unassigned</div></div>
                <div className="stat-card"><div className="st-ic"><Icon name="report" /></div><div className="st-val">{conflicts}</div><div className="st-label">Conflicts</div></div>
              </div>
              <div className="conn-banner" style={{ margin: '10px 16px 6px', borderColor: ctone === 'ok' ? undefined : undefined }}>
                <Icon name={cp.grade === 'Ready' ? 'check' : 'circleAlert'} />
                <div>
                  <b>M-06 · Field Mapping Review</b> — {cp.grade}: {cp.ready} auto-mapped · {cp.review} need review · {cp.blocked} blocked
                </div>
              </div>
              <div style={{ padding: '0 16px' }}>
                {map.map((m) => (
                  <div className="list-item" style={{ padding: '7px 0', minHeight: 0 }} key={m.field_id}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="body-small" style={{ fontWeight: 600 }}>
                        {m.label} <span className="t-muted" style={{ fontWeight: 400 }}>· {m.field_id}</span>
                      </div>
                      <div className="body-small t-muted">alias: {m.alias}{m.sens ? ' · sensitive' : ''}</div>
                    </div>
                    <span className={`pill ${m.status === 'Auto' ? 'ok' : m.status === 'Alias' ? 'info' : 'warn'}`}>
                      {m.status} · {m.conf}%
                    </span>
                  </div>
                ))}
              </div>
              <p className="body-small t-muted" style={{ margin: '10px 16px 16px' }}>
                Independent snapshot — master edits never change this instance. Proof locks only when
                rule set + zero conflicts (PRS).
              </p>
            </div>
          );
        })}
      </div>
      <NavFooter back="← Designs" next="Continue to assignments →" onBack={() => go('designs')} onNext={() => go('rules')} />
    </>
  );
}

/* ================= Stage: Assignments / rule builder (PR_stuScreenRules) ================= */

function ScreenRules({
  S,
  selected,
  students,
  onDraft,
  onSave,
  onDel,
  go,
}: {
  S: StudioState;
  selected: (Design & { sel: boolean })[];
  students: Student[];
  onDraft: (p: Partial<StudioState['draft']>) => void;
  onSave: () => void;
  onDel: (id: number) => void;
  go: (s: StudioStep) => void;
}) {
  const d = S.draft;
  const vals = FIELDS[d.field] ?? [];
  // live match preview (PR_stuDraftMatch, line 2202)
  const preview = (() => {
    if (!d.design || !selected.some((x) => x.id === d.design)) {
      return <p className="body-small t-muted">Select a project design first.</p>;
    }
    const r: Rule = { id: 0, design: d.design, field: d.field, op: d.op, values: d.values };
    const m = students.filter((s) => ruleMatch(s, r));
    const conflicts = m.filter((s) => S.rules.some((x) => ruleMatch(s, x)));
    return (
      <div className="list-item">
        <div className="li-lead"><Icon name="slidersHorizontal" /></div>
        <div className="li-body">
          <div className="title-medium">{designName(d.design)}</div>
          <div className="body-small t-muted">
            {m.length ? `Matches ${m.length} roster student(s). Example: ${m[0].fullName ?? '—'} · ${m[0].className ?? '—'}` : 'No matching roster student.'}
          </div>
          {conflicts.length ? (
            <div className="body-small" style={{ color: 'var(--md-error)' }}>
              ⚠ {conflicts.length} already match another rule — change values to avoid overlap.
            </div>
          ) : null}
        </div>
      </div>
    );
  })();

  const builder = selected.length ? (
    <>
      <div className="field">
        <label className="body-small t-muted">1 · Design</label>
        <select value={d.design} onChange={(e) => onDraft({ design: e.target.value })}>
          {selected.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="body-small t-muted">2 · Form Setting field</label>
        <select value={d.field} onChange={(e) => onDraft({ field: e.target.value, values: [] })}>
          {Object.keys(FIELDS).map((f) => <option key={f}>{f}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="body-small t-muted">3 · Operator</label>
        <select
          value={d.op}
          onChange={(e) => {
            const op = e.target.value;
            onDraft({ op, values: ['eq', 'neq'].indexOf(op) >= 0 ? d.values.slice(0, 1) : d.values });
          }}
        >
          {OPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="body-small t-muted">4 · Values</label>
        {d.op === 'has' || d.op === 'empty' ? (
          <p className="body-small t-muted">No value needed for this operator.</p>
        ) : (
          <div className="stack horiz wrap gap-8" style={{ marginTop: 8 }}>
            {vals.map((v) => {
              const on = d.values.indexOf(v) >= 0;
              return (
                <button
                  key={v}
                  className={`chip${on ? ' active' : ''}`}
                  onClick={() => {
                    if (d.op === 'eq' || d.op === 'neq') onDraft({ values: [v] });
                    else onDraft({ values: on ? d.values.filter((x) => x !== v) : [...d.values, v] });
                  }}
                >
                  {v}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="card flat">{preview}</div>
      <div className="stack horiz gap-8">
        <button className="btn filled" onClick={onSave}>Save assignment</button>
      </div>
    </>
  ) : (
    <p className="body-medium t-muted">Select one or more designs in the Design library first.</p>
  );

  return (
    <>
      <div className="card flat">
        <SubHead icon="listChecks" title="Create a design assignment" right={<Pill text="Single-field" kind="ok" />} />
        <p className="body-small t-muted" style={{ margin: '0 0 12px', padding: '0 16px' }}>
          One condition controls one design outcome. No priority; overlapping rules are conflicts,
          never silently resolved.
        </p>
        <div style={{ padding: '0 16px 16px' }}>{builder}</div>
      </div>
      <div className="card flat">
        <SubHead icon="list" title="Saved assignments" right={<Pill text={`${S.rules.length} rules`} />} />
        <div style={{ padding: '0 16px 16px' }}>
          {S.rules.length ? (
            S.rules.map((r) => {
              const n = students.filter((s) => ruleMatch(s, r)).length;
              return (
                <div className="list-item" key={r.id}>
                  <div className="li-lead"><Icon name="checkCircle" /></div>
                  <div className="li-body">
                    <div className="title-medium">{designName(r.design)}</div>
                    <div className="body-small t-muted">{r.field} · {opLabel(r.op)} · {r.values.join(', ') || '—'}</div>
                    <div className="body-small">{n} student(s)</div>
                  </div>
                  <button className="icon-btn" aria-label="Remove rule" onClick={() => onDel(r.id)}>
                    <Icon name="trash2" />
                  </button>
                </div>
              );
            })
          ) : (
            <p className="body-medium t-muted">No assignments saved yet.</p>
          )}
        </div>
      </div>
      <NavFooter back="← Designs" next="Review allocation →" onBack={() => go('designs')} onNext={() => go('allocation')} />
    </>
  );
}

/* ================= Stage: Allocation register (PR_stuScreenAllocation) ================= */

function ScreenAllocation({
  allocAll,
  rosterReady,
  go,
}: {
  allocAll: { s: Student; a: Alloc }[];
  rosterReady: boolean;
  go: (s: StudioStep) => void;
}) {
  const nRule = allocAll.filter((x) => x.a.source === 'Rule').length;
  const nConf = allocAll.filter((x) => x.a.conflict).length;
  const nUn = allocAll.filter((x) => !x.a.conflict && !x.a.design).length;
  return (
    <>
      <div className="card flat">
        <div className="stat-grid">
          <div className="stat-card"><div className="st-ic"><Icon name="checkCircle" /></div><div className="st-val">{nRule}</div><div className="st-label">Rule matched</div></div>
          <div className="stat-card"><div className="st-ic"><Icon name="report" /></div><div className="st-val">{nConf}</div><div className="st-label">Conflicts</div></div>
          <div className="stat-card"><div className="st-ic"><Icon name="helpCircle" /></div><div className="st-val">{nUn}</div><div className="st-label">Unassigned</div></div>
        </div>
        <p className="body-small t-muted" style={{ margin: '0 0 10px', padding: '0 16px 16px' }}>
          {rosterReady
            ? 'Every row is a real roster student. Resolve all conflicts and unassigned before approval.'
            : 'Loading the school roster…'}
        </p>
      </div>
      <div className="card flat" style={{ overflow: 'auto' }}>
        <table className="kv-table">
          <thead>
            <tr>
              <th>Student</th><th>Class</th><th>Gender</th><th>Design</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {allocAll.map((x) => {
              const kind = x.a.conflict ? 'err' : !x.a.design ? 'warn' : 'ok';
              const label = x.a.conflict ? 'Conflict' : !x.a.design ? 'Unassigned' : 'Allocated';
              return (
                <tr key={x.s.id}>
                  <td><b>{x.s.fullName || '—'}</b><div className="body-small t-muted">{x.s.admissionNo || x.s.id}</div></td>
                  <td>{x.s.className || '—'}</td>
                  <td>{x.s.gender || '—'}</td>
                  <td>{x.a.conflict ? 'Multiple' : designName(x.a.design)}</td>
                  <td><Pill text={label} kind={kind} /></td>
                </tr>
              );
            })}
            {!allocAll.length ? (
              <tr><td colSpan={5} className="t-muted">No students in the roster yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <NavFooter back="← Assignments" next="Continue to validation →" onBack={() => go('rules')} onNext={() => go('validation')} />
    </>
  );
}

/* ================= Stage: Validation (PR_stuScreenValidation) ================= */

function ScreenValidation({
  S,
  selected,
  allocAll,
  go,
}: {
  S: StudioState;
  selected: (Design & { sel: boolean })[];
  allocAll: { s: Student; a: Alloc }[];
  go: (s: StudioStep) => void;
}) {
  const conflicts = allocAll.filter((x) => x.a.conflict).length;
  const unassigned = allocAll.filter((x) => !x.a.conflict && !x.a.design).length;
  const exact = allocAll.every((x) => !x.a.conflict && !!x.a.design && selected.some((d) => d.id === x.a.design));
  const rulesValid = S.rules.length > 0 && S.rules.every((r) => selected.some((d) => d.id === r.design));
  const checks: [string, boolean, string][] = [
    ['At least one design selected', selected.length > 0, 'Select designs in the library.'],
    ['At least one assignment rule saved', S.rules.length > 0, 'Create explicit rules; there is no default.'],
    ['Every student has exactly one design', exact, 'Each student must match exactly one rule.'],
    ['No overlapping assignments', conflicts === 0, 'Students matching 2+ rules are conflicts.'],
    ['No unassigned students', unassigned === 0, 'Every student must be allocated.'],
    ['Rules use selected designs', rulesValid, 'Each rule must point to a selected design.'],
    ['Form Settings ↔ design mapping', selected.length > 0, 'Review the field mapping table.'],
  ];
  return (
    <>
      <div className="card flat">
        <SubHead icon="checkCircle2" title="Validation checklist" />
        <div style={{ padding: '0 16px 16px' }}>
          {checks.map(([t, ok, note]) => (
            <div className="list-item" key={t}>
              <div className="li-lead"><Icon name={ok ? 'checkCircle' : 'circleAlert'} /></div>
              <div className="li-body">
                <div className="title-medium">{t}</div>
                <div className="body-small t-muted">{note}</div>
              </div>
              <Pill text={ok ? 'Passed' : 'Pending'} kind={ok ? 'ok' : 'err'} />
            </div>
          ))}
        </div>
      </div>
      <NavFooter back="← Allocation" next="Continue to proofs →" onBack={() => go('allocation')} onNext={() => go('proofs')} />
    </>
  );
}

/* ================= Stage: Proofs (PR_stuScreenProofs) ================= */

function ScreenProofs({
  S,
  students,
  setS,
  go,
}: {
  S: StudioState;
  students: Student[];
  setS: React.Dispatch<React.SetStateAction<StudioState>>;
  go: (s: StudioStep) => void;
}) {
  const q = S.proofQ.toLowerCase();
  const list = students.filter((s) => (s.fullName ?? '').toLowerCase().includes(q));
  const idx = S.proofIdx >= list.length ? 0 : S.proofIdx;
  const cur = list[idx];
  const a = cur ? alloc(cur, S.rules) : null;
  const d = cur && a && !a.conflict && a.design ? S.designs.find((x) => x.id === a.design) : undefined;
  return (
    <>
      <div className="card flat">
        <div className="field" style={{ padding: '16px 16px 4px' }}>
          <label className="body-small t-muted">Find student</label>
          <input
            placeholder="Name or admission no."
            value={S.proofQ}
            onChange={(e) => setS((x) => ({ ...x, proofQ: e.target.value, proofIdx: 0 }))}
          />
        </div>
        <div className="stack gap-4" style={{ maxHeight: 260, overflow: 'auto', padding: '0 16px 16px' }}>
          {list.length ? (
            list.map((s, i) => (
              <div
                key={s.id}
                className={`list-item${i === idx ? ' selected' : ''}`}
                onClick={() => setS((x) => ({ ...x, proofIdx: i }))}
                role="button"
                tabIndex={0}
              >
                <div className="li-body">
                  <div className="li-title">{s.fullName}</div>
                  <div className="li-sub">{s.className} · {s.gender}</div>
                </div>
                {S.reviewed[s.id] ? <Pill text="Reviewed" kind="ok" /> : null}
              </div>
            ))
          ) : (
            <p className="body-medium t-muted">No students match.</p>
          )}
        </div>
      </div>
      <div className="card flat">
        <SubHead
          icon="badge"
          title={cur ? cur.fullName ?? '—' : '—'}
          right={d ? <Pill text={d.name} kind="ok" /> : a?.conflict ? <Pill text="Conflict" kind="err" /> : <Pill text="Unassigned" kind="warn" />}
        />
        <div className="body-small t-muted" style={{ padding: '0 16px' }}>
          {cur ? `${cur.className ?? ''} · ${cur.gender ?? ''} · ${cur.admissionNo ?? ''}` : ''}
        </div>
        <div className="id-pair" style={{ justifyContent: 'center', margin: '14px 0' }}>
          {cur ? (
            d ? <IdPreview d={d} /> : (
              <p className="body-medium" style={{ color: 'var(--md-error)' }}>
                {a?.conflict ? 'Conflict — resolve before a proof can be generated.' : 'Unassigned — create a rule first.'}
              </p>
            )
          ) : (
            <p className="body-medium t-muted">No student selected.</p>
          )}
        </div>
        <div className="stack horiz gap-8" style={{ padding: '0 16px' }}>
          {cur ? (
            <button
              className="btn tonal"
              onClick={() =>
                setS((x) => {
                  const reviewed = { ...x.reviewed };
                  if (reviewed[cur.id]) delete reviewed[cur.id];
                  else reviewed[cur.id] = true;
                  return { ...x, reviewed };
                })
              }
            >
              {S.reviewed[cur.id] ? 'Mark not reviewed' : 'Mark reviewed'}
            </button>
          ) : null}
        </div>
        <p className="body-small t-muted" style={{ margin: '10px 0 16px', padding: '0 16px' }}>
          Individual proof review is optional and does not block locking.
        </p>
      </div>
      <NavFooter back="← Validation" next="Approve & lock →" onBack={() => go('validation')} onNext={() => go('approval')} />
    </>
  );
}

/* ================= Stage: Approve & lock (PR_stuScreenApproval) ================= */

function ScreenApproval({
  S,
  gate,
  onConfirm,
  onLock,
  go,
}: {
  S: StudioState;
  gate: { pre: [string, boolean][]; allOk: boolean; unmet: [string, boolean][] };
  onConfirm: (k: 'source' | 'photos' | 'layout') => void;
  onLock: () => void;
  go: (s: StudioStep) => void;
}) {
  const labels: Record<string, string> = {
    source: 'I confirm source data & Form Settings are correct.',
    photos: 'I confirm student photos are present & suitable.',
    layout: 'I confirm front/back layout & mapped fields.',
  };
  return (
    <>
      <div className="card flat">
        <SubHead icon="lock" title="Pre-lock requirements" />
        <div style={{ padding: '0 16px 16px' }}>
          {gate.pre.map(([t, ok]) => (
            <div className="list-item" key={t}>
              <div className="li-lead"><Icon name={ok ? 'checkCircle' : 'circleDot'} /></div>
              <div className="li-body"><div className="title-medium">{t}</div></div>
            </div>
          ))}
        </div>
      </div>
      <div className="card flat">
        <SubHead icon="verified" title="Principal confirmations" />
        <div style={{ padding: '0 16px 16px' }}>
          {(['source', 'photos', 'layout'] as const).map((k) => (
            <label className="list-item" key={k}>
              <input type="checkbox" checked={S.confirm[k]} onChange={() => onConfirm(k)} />
              <span className="body-medium">{labels[k]}</span>
            </label>
          ))}
          <p className="body-small t-muted" style={{ margin: '8px 0 0' }}>
            Reviewing every individual proof is optional.
          </p>
        </div>
      </div>
      <div className="card flat">
        <div style={{ padding: 16 }}>
          <button
            className="btn filled"
            style={{ width: '100%' }}
            disabled={!gate.allOk || S.locked}
            onClick={onLock}
          >
            {S.locked ? 'Project proof locked' : 'Approve & lock project proof'}
          </button>
          {!gate.allOk ? (
            <p className="body-small t-muted" style={{ margin: '8px 0 0' }}>
              Lock disabled — resolve first: {gate.unmet.slice(0, 2).map((p) => p[0]).join('; ')}
              {gate.unmet.length > 2 ? ` +${gate.unmet.length - 2} more` : ''}.
            </p>
          ) : null}
          {S.locked ? (
            <p className="body-small t-muted" style={{ margin: '8px 0 0' }}>
              Locked. Use change requests for revisions.
            </p>
          ) : null}
        </div>
      </div>
      <NavFooter back="← Proofs" next="Change requests →" onBack={() => go('proofs')} onNext={() => go('changes')} />
    </>
  );
}

/* ================= Stage: Change requests (PR_stuScreenChanges) ================= */

function ScreenChanges({
  S,
  crType,
  setCrType,
  crReason,
  setCrReason,
  onSubmit,
  go,
}: {
  S: StudioState;
  crType: string;
  setCrType: (v: string) => void;
  crReason: string;
  setCrReason: (v: string) => void;
  onSubmit: () => void;
  go: (s: StudioStep) => void;
}) {
  return (
    <>
      <div className="card flat">
        <SubHead icon="pencil" title="Submit a change request" />
        <div style={{ padding: '0 16px 16px' }}>
          <p className="body-small t-muted" style={{ margin: '0 0 12px' }}>
            After lock, request changes instead of editing directly. The Production Manager must
            approve before printing.
          </p>
          <div className="field">
            <label className="body-small t-muted">What needs to change?</label>
            <select value={crType} onChange={(e) => setCrType(e.target.value)}>
              <option>Design layout or artwork</option>
              <option>Student field mapping</option>
              <option>Student allocation rule</option>
              <option>Card text or data correction</option>
            </select>
          </div>
          <div className="field">
            <label className="body-small t-muted">Reason and details</label>
            <input value={crReason} onChange={(e) => setCrReason(e.target.value)} placeholder="Describe the required change" />
          </div>
          <button className="btn filled" onClick={onSubmit}>Submit to Production Manager</button>
        </div>
      </div>
      <div className="card flat">
        <SubHead icon="history" title="Request history" />
        <div style={{ padding: '0 16px 16px' }}>
          {S.requests.length ? (
            S.requests.map((r) => (
              <div className="list-item" key={r.id}>
                <div className="li-lead"><Icon name="history" /></div>
                <div className="li-body">
                  <div className="title-medium">Request #{r.id} · {r.type}</div>
                  <div className="body-small t-muted">{r.reason} · {r.scope}</div>
                </div>
                <Pill text={r.status} kind="warn" />
              </div>
            ))
          ) : (
            <p className="body-medium t-muted">No change requests submitted.</p>
          )}
        </div>
      </div>
      <NavFooter back="← Approve & lock" next="Version history →" onBack={() => go('approval')} onNext={() => go('history')} />
    </>
  );
}

/* ================= Stage: Version history (PR_stuScreenHistory) ================= */

function ScreenHistory({ S, go }: { S: StudioState; go: (s: StudioStep) => void }) {
  return (
    <>
      <div className="card flat">
        <SubHead icon="history" title="Proof version history" />
        <div style={{ padding: '0 16px 16px' }}>
          <p className="body-small t-muted" style={{ margin: '0 0 10px' }}>
            Trace design selections, assignment changes, approvals, locks and controlled revisions.
          </p>
          {S.version ? (
            <div className="list-item">
              <div className="li-lead"><Icon name="checkCircle" /></div>
              <div className="li-body">
                <div className="title-medium">Proof version {S.version}.0 locked</div>
                <div className="body-small t-muted">Principal · Entire project scope</div>
              </div>
              <Pill text="Active" kind="ok" />
            </div>
          ) : (
            <p className="body-medium t-muted">
              No proof versions locked yet. Your draft configuration is being prepared.
            </p>
          )}
        </div>
      </div>
      <div className="stack horiz gap-8" style={{ marginTop: 14 }}>
        <button className="btn tonal" onClick={() => go('changes')}>← Change requests</button>
      </div>
    </>
  );
}

/* ================= Standalone Projects screen (rail "Projects") ================= */

export function Projects() {
  const { setSection, setStudioStep } = usePrincipal();
  const data = usePrincipalData();
  const students = data?.students ?? [];
  const projects = [
    { id: 'p-annual', name: 'Annual ID Card 2026–27', scope: 'All campuses · Students', status: 'In review', due: '15 Dec 2026' },
    { id: 'p-adm', name: 'New Admission Batch 2026', scope: 'Selected campuses · New joiners', status: 'Draft', due: '30 Nov 2026' },
    { id: 'p-staff', name: 'Staff Identity Cards 2026', scope: 'All campuses · Staff', status: 'Proofing', due: '10 Dec 2026' },
  ];
  const open = () => {
    setStudioStep('designs');
    setSection('studio');
  };
  return (
    <section className="screen" data-screen="projects">
      <div className="content">
        <div className="stack gap-12">
          {projects.map((p) => (
            <div key={p.id} className="card flat" role="button" tabIndex={0} onClick={open}>
              <div className="title-medium" style={{ margin: '0 0 4px' }}>{p.name}</div>
              <div className="body-small t-muted" style={{ margin: '0 0 10px' }}>{p.scope}</div>
              <div className="stack horiz wrap gap-8" style={{ margin: '0 0 12px' }}>
                <span className="chip">{p.status}</span>
                <span className="chip">Due {p.due}</span>
              </div>
              <div className="body-small t-muted" style={{ margin: '0 0 12px' }}>
                Estimated volume · {p.id === 'p-staff' ? '—' : `${students.length} cards`}
              </div>
              <div className="stack horiz gap-8">
                <button className="btn tonal" onClick={(e) => { e.stopPropagation(); open(); }}>
                  Open in Studio →
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="body-small t-muted" style={{ margin: '4px 0 0' }}>
          Select a project to design, assign and approve it in the Design &amp; Proof Studio. Card
          volumes are the live roster size; staff-card volume has no endpoint yet (—).
        </p>
      </div>
    </section>
  );
}
