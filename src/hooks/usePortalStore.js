import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  INITIAL_DEPARTMENTS,
  INITIAL_REQUIREMENTS,
  INITIAL_SESSIONS,
  INITIAL_UNAVAILABLE,
} from '../data/initialData';

const STORAGE_KEY = 'crown_vet_phaze_portal_v9';
const ROW_ID = 'crown-vet-2027-q1';

export function usePortalStore() {
  const [departments, setDepartments] = useState(INITIAL_DEPARTMENTS);
  const [requirements, setRequirements] = useState(INITIAL_REQUIREMENTS);
  const [sessions, setSessions] = useState(INITIAL_SESSIONS);
  const [unavailableDates, setUnavailableDates] = useState(INITIAL_UNAVAILABLE);
  const [syncState, setSyncState] = useState(isSupabaseConfigured ? 'loading' : 'local');
  const [lastSaved, setLastSaved] = useState(null);

  const applyRow = useCallback((data) => {
    if (!data) return;
    if (Array.isArray(data.departments) && data.departments.length) setDepartments(data.departments);
    if (Array.isArray(data.requirements)) setRequirements(data.requirements);
    if (Array.isArray(data.sessions)) setSessions(data.sessions);
    if (Array.isArray(data.unavailable)) setUnavailableDates(data.unavailable);
    if (data.updated_at) setLastSaved(data.updated_at);
  }, []);

  useEffect(() => {
    let active = true;
    let channel = null;

    async function load() {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('portal_state')
          .select('*')
          .eq('id', ROW_ID)
          .maybeSingle();

        if (!active) return;

        if (!error && data) {
          applyRow(data);
          setSyncState('supabase');
        } else if (!error && !data) {
          await supabase.from('portal_state').upsert({
            id: ROW_ID,
            departments: INITIAL_DEPARTMENTS,
            requirements: INITIAL_REQUIREMENTS,
            sessions: INITIAL_SESSIONS,
            unavailable: INITIAL_UNAVAILABLE,
            updated_at: new Date().toISOString(),
          });
          if (active) setSyncState('supabase');
        }

        // Subscribe to live multi-user changes across browsers
        channel = supabase
          .channel('portal_state_live')
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'portal_state', filter: `id=eq.${ROW_ID}` },
            (payload) => {
              if (active && payload.new) applyRow(payload.new);
            }
          )
          .subscribe();
        return;
      }

      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.departments) setDepartments(parsed.departments);
          if (parsed.requirements) setRequirements(parsed.requirements);
          if (parsed.sessions) setSessions(parsed.sessions);
          if (parsed.unavailableDates) setUnavailableDates(parsed.unavailableDates);
          if (parsed.updatedAt) setLastSaved(parsed.updatedAt);
        }
      } catch {
        // ignore storage errors
      }
      if (active) setSyncState('local');
    }

    load();
    return () => {
      active = false;
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [applyRow]);

  // Persist only the changed slice in Supabase so concurrent edits in different sections never overwrite each other
  const persistSlice = useCallback(async (patch, localFullState) => {
    const now = new Date().toISOString();
    setLastSaved(now);
    try {
      const existingRaw = localStorage.getItem(STORAGE_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...existing,
          ...localFullState,
          updatedAt: now,
        })
      );
    } catch {
      // ignore
    }

    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('portal_state')
        .update({ ...patch, updated_at: now })
        .eq('id', ROW_ID);
    }
  }, []);

  const updateSession = useCallback(
    (sessionId, patch) => {
      setSessions((prev) => {
        const next = prev.map((s) => (s.id === sessionId ? { ...s, ...patch } : s));
        persistSlice({ sessions: next }, { sessions: next });
        return next;
      });
    },
    [persistSlice]
  );

  const deleteSession = useCallback(
    (sessionId) => {
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== sessionId);
        persistSlice({ sessions: next }, { sessions: next });
        return next;
      });
    },
    [persistSlice]
  );

  const createOrBookSession = useCallback(
    (payload) => {
      setSessions((prev) => {
        const newSession = {
          id: `sess-${Date.now()}`,
          month: payload.data.date.slice(0, 7),
          completedSummary: '',
          deliverableLink: '',
          phazeConfidence: 'Not Rated',
          scopeWritten: 'Pending Manthan confirmation.',
          lead: payload.data.sessionKind === 'Support Session' ? 'Phaze AI Team' : 'Manthan Jethwani',
          sessionKind: payload.data.sessionKind || 'Main Session',
          attendeeEmails: '',
          ...payload.data,
          bookingStatus: 'HOD Requested',
        };
        const next = [...prev, newSession].sort((a, b) => a.date.localeCompare(b.date));
        persistSlice({ sessions: next }, { sessions: next });
        return next;
      });
    },
    [persistSlice]
  );

  const addUnavailableDate = useCallback(
    ({ date, note }) => {
      setUnavailableDates((prev) => {
        if (prev.some((u) => u.date === date)) return prev;
        const entry = {
          id: `unavail-${Date.now()}`,
          date,
          note: note?.trim() || 'Unavailable',
        };
        const next = [...prev, entry].sort((a, b) => a.date.localeCompare(b.date));
        persistSlice({ unavailable: next }, { unavailableDates: next });
        return next;
      });
    },
    [persistSlice]
  );

  const removeUnavailableDate = useCallback(
    (id) => {
      setUnavailableDates((prev) => {
        const next = prev.filter((u) => u.id !== id);
        persistSlice({ unavailable: next }, { unavailableDates: next });
        return next;
      });
    },
    [persistSlice]
  );

  const addRequirement = useCallback(
    (req) => {
      const newReq = {
        id: `req-${Date.now()}`,
        ...req,
      };
      setRequirements((prev) => {
        const next = [newReq, ...prev];
        persistSlice({ requirements: next }, { requirements: next });
        return next;
      });
    },
    [persistSlice]
  );

  const restoreRequirement = useCallback(
    (req, index = 0) => {
      setRequirements((prev) => {
        if (prev.some((r) => r.id === req.id)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, req);
        persistSlice({ requirements: next }, { requirements: next });
        return next;
      });
    },
    [persistSlice]
  );

  const updateRequirement = useCallback(
    (reqId, patch) => {
      setRequirements((prev) => {
        const next = prev.map((r) => (r.id === reqId ? { ...r, ...patch } : r));
        persistSlice({ requirements: next }, { requirements: next });
        return next;
      });
    },
    [persistSlice]
  );

  const deleteRequirement = useCallback(
    (reqId) => {
      setRequirements((prev) => {
        const next = prev.filter((r) => r.id !== reqId);
        persistSlice({ requirements: next }, { requirements: next });
        return next;
      });
    },
    [persistSlice]
  );

  const updateDepartment = useCallback(
    (deptId, patch) => {
      setDepartments((prev) => {
        const next = prev.map((d) => (d.id === deptId ? { ...d, ...patch } : d));
        persistSlice({ departments: next }, { departments: next });
        return next;
      });
    },
    [persistSlice]
  );

  const resetDemoData = useCallback(() => {
    setDepartments(INITIAL_DEPARTMENTS);
    setRequirements(INITIAL_REQUIREMENTS);
    setSessions(INITIAL_SESSIONS);
    setUnavailableDates(INITIAL_UNAVAILABLE);
    persistSlice(
      {
        departments: INITIAL_DEPARTMENTS,
        requirements: INITIAL_REQUIREMENTS,
        sessions: INITIAL_SESSIONS,
        unavailable: INITIAL_UNAVAILABLE,
      },
      {
        departments: INITIAL_DEPARTMENTS,
        requirements: INITIAL_REQUIREMENTS,
        sessions: INITIAL_SESSIONS,
        unavailableDates: INITIAL_UNAVAILABLE,
      }
    );
  }, [persistSlice]);

  const importPortalJson = useCallback(
    (parsed) => {
      const d = Array.isArray(parsed.departments) ? parsed.departments : departments;
      const r = Array.isArray(parsed.requirements) ? parsed.requirements : requirements;
      const s = Array.isArray(parsed.sessions) ? parsed.sessions : sessions;
      const u = Array.isArray(parsed.unavailableDates) ? parsed.unavailableDates : unavailableDates;
      setDepartments(d);
      setRequirements(r);
      setSessions(s);
      setUnavailableDates(u);
      persistSlice(
        { departments: d, requirements: r, sessions: s, unavailable: u },
        { departments: d, requirements: r, sessions: s, unavailableDates: u }
      );
    },
    [departments, requirements, sessions, unavailableDates, persistSlice]
  );

  return {
    departments,
    requirements,
    sessions,
    unavailableDates,
    syncState,
    lastSaved,
    updateSession,
    deleteSession,
    createOrBookSession,
    addUnavailableDate,
    removeUnavailableDate,
    addRequirement,
    restoreRequirement,
    updateRequirement,
    deleteRequirement,
    updateDepartment,
    resetDemoData,
    importPortalJson,
  };
}
