'use client';

/**
 * Campus-scoped wrapper around the ONE shared BulkUploadWizard.
 *
 * Used by the two platform web surfaces that choose a campus:
 *   • Super Admin (/admin)        — Owner scope, every campus
 *   • Admin (/internal-admin)     — platform staff, campus chosen from the same read
 *
 * The campus list comes from the only real cross-campus read (`GET /projects`,
 * `campus.read`). If the caller lacks that permission the server answers 403 and
 * we show the code — never an invented campus list.
 */

import { useEffect, useState } from 'react';
import BulkUploadWizard from '@/components/BulkUploadWizard';
import { projectsApi } from '@/lib/api';
import { getToken } from '@/lib/session';

export default function CampusBulkUpload({
  sections = ['student', 'teacher', 'staff'],
}: {
  sections?: ('student' | 'teacher' | 'staff')[];
}) {
  const [campuses, setCampuses] = useState<{ id: string; name: string }[]>([]);
  const [campusId, setCampusId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) { setError('Not signed in.'); return; }
    projectsApi
      .list(token)
      .then((res) => {
        // One entry per distinct client (campus) — projects share a client.
        const seen = new Map<string, string>();
        (res.data ?? []).forEach((p) => {
          if (p.client_id && !seen.has(p.client_id)) seen.set(p.client_id, p.client_name || p.client_id);
        });
        const list = [...seen.entries()].map(([id, name]) => ({ id, name }));
        setCampuses(list);
        setCampusId((c) => c || list[0]?.id || '');
      })
      .catch((e) =>
        setError(e?.code ? `${e.code}: ${e.message}` : e?.message || 'Could not load campuses'),
      );
  }, []);

  return (
    <div>
      {error ? (
        <p className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          Campus list unavailable — {error}
        </p>
      ) : null}
      <BulkUploadWizard
        section={sections[0]}
        sections={sections}
        scope="campus"
        campuses={campuses}
        campusId={campusId}
        onCampusChange={setCampusId}
      />
    </div>
  );
}
