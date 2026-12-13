'use client';

import { useCallback, useEffect, useState } from 'react';
import { schoolApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * School portal — Students (Wave 4).
 * GET /school/students (roster of the caller's OWN school) + GET /school/classes.
 * POST /school/students (CreateStudentDto) and PATCH /school/students/:id
 * (UpdateStudentDto) mutate the roster; the list refreshes after each write.
 *
 * Response shapes below are read directly off
 * backend/src/modules/school/school-data.service.ts (students()/classes()/
 * CreateStudentDto/UpdateStudentDto) — no invented fields, no fake rows.
 * Authorization is enforced server-side (schoolApi sends the in-memory token;
 * the backend re-checks `client` scope + role). This UI is presentation only.
 */

// Roster row — matches students() projection exactly.
interface StudentRow {
  id: string;
  admissionNo: string | null;
  fullName: string | null;
  rollNo: number | string | null;
  gender: string;
  guardian: string;
  bloodGroup: string;
  status: string | null;
}

// GET /school/classes -> { data: { id, name, classScope }[] }
interface ClassRow {
  id: string;
  name: string | null;
  classScope: string | null;
}

const SCHOOL_ROLES = ['school_admin', 'principal', 'teacher', 'staff'];

/** The schoolApi returns loosely-typed rows; narrow them to the shape the
 *  backend actually projects (school-data.service.ts). */
function asRows<T>(rows: unknown): T[] {
  return (rows as unknown as T[]) ?? [];
}

export default function SchoolStudentsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // editingId !== null => form is in edit mode for that student.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    Promise.all([
      schoolApi.students(token).then((res) => setStudents(asRows<StudentRow>(res.data))),
      schoolApi.classes(token).then((res) => setClasses(asRows<ClassRow>(res.data))),
    ])
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : 'Could not load students';
        setError(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  function closeForm() {
    setEditingId(null);
    setShowForm(false);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Students</h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Roster of your campus, ordered by roll number.
          </p>
        </div>
        {!showForm && (
          <button
            onClick={() => {
              setEditingId(null);
              setNotice(null);
              setShowForm(true);
            }}
            className="rounded bg-primary px-3 py-1.5 text-sm text-on-primary"
          >
            Add student
          </button>
        )}
      </div>

      {role !== null && !SCHOOL_ROLES.includes(role) && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-warning">
          You are signed in as “{role}”. This screen is for school roles
          (principal / teacher / staff); the backend still decides what you may read or change.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-success">
          {notice}
        </p>
      )}

      {(showForm || editingId) && (
        <StudentForm
          key={editingId ?? '__create__'}
          editing={editingId ? students.find((s) => s.id === editingId) ?? null : null}
          onDone={(msg) => {
            setNotice(msg);
            closeForm();
            load();
          }}
          onCancel={closeForm}
          onError={(msg) => setError(msg)}
        />
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-sm text-on-surface-variant">Loading students…</p>
        ) : students.length === 0 ? (
          <div className="rounded-lg border border-outline-variant bg-surface p-6 text-center text-sm text-on-surface-variant">
            No students yet. Use “Add student” to enroll the first one.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface">
            <table className="min-w-full divide-y divide-outline-variant text-sm">
              <thead className="bg-surface">
                <tr>
                  {['Admission no', 'Name', 'Roll', 'Gender', 'Guardian', 'Blood group', 'Status', 'Actions'].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-on-surface-variant"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {students.map((s) => (
                  <tr key={s.id} className="text-on-surface-variant">
                    <td className="px-4 py-3 font-mono text-xs">{s.admissionNo ?? '—'}</td>
                    <td className="px-4 py-3 font-medium text-on-surface">{s.fullName ?? '—'}</td>
                    <td className="px-4 py-3">{s.rollNo ?? '—'}</td>
                    <td className="px-4 py-3">{s.gender || '—'}</td>
                    <td className="px-4 py-3">{s.guardian || '—'}</td>
                    <td className="px-4 py-3">{s.bloodGroup || '—'}</td>
                    <td className="px-4 py-3">
                      {s.status ? (
                        <span className="rounded bg-surface-container px-2 py-0.5 text-xs text-on-surface-variant">
                          {s.status}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => {
                          setNotice(null);
                          setEditingId(s.id);
                          setShowForm(false);
                        }}
                        className="rounded border border-outline px-2 py-1 text-xs text-on-surface-variant hover:bg-surface"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {classes.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Classes</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {classes.map((c) => (
              <span
                key={c.id}
                className="rounded-lg border border-outline-variant bg-surface px-3 py-1.5 text-sm text-on-surface-variant"
              >
                {c.name ?? '—'}
                {c.classScope ? (
                  <span className="ml-2 text-xs text-outline">{c.classScope}</span>
                ) : null}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Add / edit student form. Fields mirror CreateStudentDto / UpdateStudentDto
 * (admissionNo, fullName, rollNo, gender, guardian, bloodGroup; edit adds
 * status). admissionNo + fullName are required on create (backend validation).
 */
function StudentForm({
  editing,
  onDone,
  onCancel,
  onError,
}: {
  editing: StudentRow | null;
  onDone: (msg: string) => void;
  onCancel: () => void;
  onError: (msg: string | null) => void;
}) {
  const [admissionNo, setAdmissionNo] = useState(editing?.admissionNo ?? '');
  const [fullName, setFullName] = useState(editing?.fullName ?? '');
  const [rollNo, setRollNo] = useState(
    editing?.rollNo !== null && editing?.rollNo !== undefined ? String(editing.rollNo) : '',
  );
  const [gender, setGender] = useState(editing?.gender ?? '');
  const [guardian, setGuardian] = useState(editing?.guardian ?? '');
  const [bloodGroup, setBloodGroup] = useState(editing?.bloodGroup ?? '');
  const [status, setStatus] = useState(editing?.status ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token) {
      onError('Not signed in.');
      return;
    }
    setBusy(true);
    onError(null);
    // rollNo is numeric in the backend; only send when a value was entered so
    // an empty field stays null server-side rather than coercing '' to a number.
    const rollNoNum = rollNo.trim() === '' ? undefined : Number(rollNo);
    const body: Record<string, unknown> = {
      admissionNo: admissionNo.trim(),
      fullName: fullName.trim(),
      rollNo: rollNoNum,
      gender: gender.trim(),
      guardian: guardian.trim(),
      bloodGroup: bloodGroup.trim(),
    };
    try {
      if (editing) {
        // UpdateStudentDto: no admissionNo; status is editable on update.
        const update: Record<string, unknown> = { ...body, status: status.trim() };
        delete update.admissionNo;
        await schoolApi.updateStudent(token, editing.id, update);
        onDone(`Saved “${fullName.trim()}”.`);
      } else {
        await schoolApi.createStudent(token, body);
        onDone(`Added “${fullName.trim()}”.`);
      }
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-4 rounded-lg border border-outline-variant bg-surface p-4"
    >
      <h2 className="text-lg font-semibold">
        {editing ? 'Edit student' : 'Add student'}
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          label="Admission no *"
          value={admissionNo}
          onChange={setAdmissionNo}
          disabled={!!editing}
          placeholder="e.g. ADM-1001"
        />
        <Field label="Full name *" value={fullName} onChange={setFullName} />
        <Field label="Roll no" value={rollNo} onChange={setRollNo} type="number" />
        <Field label="Gender" value={gender} onChange={setGender} />
        <Field label="Guardian" value={guardian} onChange={setGuardian} />
        <Field label="Blood group" value={bloodGroup} onChange={setBloodGroup} />
        {editing && (
          <Field label="Status" value={status} onChange={setStatus} />
        )}
      </div>
      {editing && (
        <p className="mt-2 text-xs text-outline">
          Admission no cannot be changed. UpdateStudentDto does not accept it.
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={busy || !admissionNo.trim() || !fullName.trim()}
          className="rounded bg-primary px-3 py-1.5 text-sm text-on-primary disabled:opacity-50"
        >
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Add student'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-outline px-3 py-1.5 text-sm text-on-surface-variant hover:bg-surface"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  disabled = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-on-surface-variant">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded border border-outline px-3 py-1.5 text-sm disabled:bg-surface-container"
      />
    </label>
  );
}
