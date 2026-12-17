import React, { useState, useEffect, useMemo } from 'react';
import { X, CalendarPlus, Ban, Lock } from 'lucide-react';
import { MONTHS } from '../data/initialData';
import { formatNiceDate } from '../utils/date';

export function BookSessionModal({
  departments,
  unavailableDates,
  sessions = [],
  roleMode,
  prefillDate,
  prefillSlot,
  onClose,
  onSubmitBooking,
}) {
  const initialDept = prefillSlot?.deptId || 'hr';
  const initialDate = prefillSlot?.date || prefillDate || '2027-01-13';
  const [deptId, setDeptId] = useState(initialDept);
  const [date, setDate] = useState(initialDate);
  const [sessionKind, setSessionKind] = useState(prefillSlot?.sessionKind || 'Main Session');
  const [time, setTime] = useState(prefillSlot?.time || '14:00 – 17:30');
  const [durationHours, setDurationHours] = useState(prefillSlot?.durationHours || 3.5);
  const [mode, setMode] = useState(
    prefillSlot?.mode || (initialDate.startsWith('2027-03') ? 'Online' : 'In-Person')
  );
  const [title, setTitle] = useState('');
  const [attendees, setAttendees] = useState('');
  const [hodRequestNote, setHodRequestNote] = useState('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const itAdminLocked = deptId === 'it-admin' && roleMode !== 'manthan';
  const blockedEntry = unavailableDates.find((u) => u.date === date);

  const selectedBucketInfo = useMemo(() => {
    const monthId = date.slice(0, 7);
    const monthObj = MONTHS.find((m) => m.id === monthId);
    if (!monthObj) return null;
    const isMain = sessionKind !== 'Support Session';
    const key =
      isMain && mode === 'In-Person'
        ? 'mainInPerson'
        : isMain && mode === 'Online'
        ? 'mainOnline'
        : !isMain && mode === 'In-Person'
        ? 'supportInPerson'
        : 'supportOnline';
    const planned = monthObj.quotas[key];
    const used = sessions.filter(
      (s) =>
        s.month === monthId &&
        s.bookingStatus !== 'Open Slot' &&
        ((s.sessionKind || 'Main Session') !== 'Support Session') === isMain &&
        s.mode === mode
    ).length;
    const remaining = Math.max(0, planned - used);
    return { monthLabel: monthObj.shortLabel, planned, used, remaining };
  }, [date, sessionKind, mode, sessions]);

  const handleDeptChange = (val) => {
    setDeptId(val);
    if (val === 'it-admin') {
      setMode('Online');
      setSessionKind('Main Session');
      setDurationHours(4);
      setTime('10:30 – 14:30');
    }
  };

  const handleKindChange = (kind) => {
    setSessionKind(kind);
    if (kind === 'Support Session') {
      setDurationHours(2);
      setTime('11:00 – 13:00');
    } else {
      setDurationHours(deptId === 'it-admin' ? 4 : 3.5);
      setTime(deptId === 'it-admin' ? '10:30 – 14:30' : '14:00 – 17:30');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (itAdminLocked || blockedEntry) return;
    const deptObj = departments.find((d) => d.id === deptId);
    const defaultLabel =
      sessionKind === 'Support Session'
        ? `${deptObj?.shortName || deptObj?.name} Support`
        : `${deptObj?.shortName || deptObj?.name} Session`;
    const finalTitle =
      title.trim() ||
      (deptId === 'it-admin'
        ? 'IT & Admin Combined (2h IT + 2h Admin)'
        : defaultLabel);

    onSubmitBooking({
      existingSlotId: prefillSlot?.id || null,
      data: {
        deptId,
        date,
        month: date.slice(0, 7),
        time,
        durationHours: Number(durationHours),
        sessionKind,
        mode,
        title: finalTitle,
        attendees: attendees.trim() || deptObj?.hod || 'Department Team',
        hodRequestNote: hodRequestNote.trim(),
        splitDetails: deptId === 'it-admin' ? '2h IT + 2h Admin' : '',
      },
    });
    onClose();
  };

  return (
    <div
      className="overlay-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div>
            <h3 id="book-modal-title" style={{ fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarPlus size={18} /> Book Next Session
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--text-soft)' }}>
              Choose Main Session or Support Session, pick any open date, and list your goals.
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="panel-body">
            {unavailableDates.length > 0 && (
              <div style={{ fontSize: 12, color: '#991b1b', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 12px', lineHeight: 1.45 }}>
                <strong>Blocked Dates:</strong>{' '}
                {unavailableDates.map((u) => formatNiceDate(u.date).replace(', 2027', '')).join(' · ')}
              </div>
            )}

            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="book-dept">Department</label>
                <select
                  id="book-dept"
                  className="select"
                  value={deptId}
                  onChange={(e) => handleDeptChange(e.target.value)}
                >
                  {departments.map((d) => {
                    const disabled = d.id === 'it-admin' && roleMode !== 'manthan';
                    return (
                      <option key={d.id} value={d.id} disabled={disabled}>
                        {disabled ? `${d.name} (Reserved)` : d.name}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="book-kind">Session Type</label>
                <select
                  id="book-kind"
                  className="select"
                  value={sessionKind}
                  onChange={(e) => handleKindChange(e.target.value)}
                >
                  <option value="Main Session">Main Session (3–4 hrs · Manthan)</option>
                  <option value="Support Session">Support Session (2 hrs · Phaze Team)</option>
                </select>
              </div>
            </div>

            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="book-date">Date</label>
                <input
                  id="book-date"
                  type="date"
                  className="input"
                  min="2027-01-01"
                  max="2027-03-31"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="book-mode">Mode &amp; Time</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select id="book-mode" className="select" style={{ width: 118, flexShrink: 0 }} value={mode} onChange={(e) => setMode(e.target.value)}>
                    <option value="In-Person">In-Person</option>
                    <option value="Online">Online</option>
                  </select>
                  <input
                    aria-label="Time Window"
                    className="input"
                    style={{ minWidth: 0, flex: 1 }}
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {blockedEntry && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b', padding: '10px 12px', borderRadius: 8, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Ban size={14} /> Manthan is unavailable on {formatNiceDate(date)} ({blockedEntry.note}). Pick another date.
              </div>
            )}

            {itAdminLocked && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: 8, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={14} /> IT &amp; Admin slots are reserved and kept empty for separate scheduling.
              </div>
            )}

            {selectedBucketInfo && (
              <div
                style={{
                  fontSize: 12,
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: `1px solid ${selectedBucketInfo.remaining === 0 ? '#fde68a' : '#bfdbfe'}`,
                  background: selectedBucketInfo.remaining === 0 ? '#fffbeb' : '#eff6ff',
                  color: selectedBucketInfo.remaining === 0 ? '#92400e' : '#1e40af',
                }}
              >
                {selectedBucketInfo.planned === 0 ? (
                  <>No {mode} {sessionKind}s are planned in {selectedBucketInfo.monthLabel}. Consider switching Mode.</>
                ) : selectedBucketInfo.remaining === 0 ? (
                  <>All {selectedBucketInfo.planned} {mode} {sessionKind} slots for {selectedBucketInfo.monthLabel} are already booked.</>
                ) : (
                  <><strong>{selectedBucketInfo.remaining} of {selectedBucketInfo.planned}</strong> {mode} {sessionKind} slots left in {selectedBucketInfo.monthLabel}.</>
                )}
              </div>
            )}

            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="book-title">Session Title (Optional)</label>
                <input
                  id="book-title"
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., HR #2: Rostering"
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="book-attendees">Attendees (Optional)</label>
                <input
                  id="book-attendees"
                  className="input"
                  value={attendees}
                  onChange={(e) => setAttendees(e.target.value)}
                  placeholder="Team names"
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="book-goals">Top Tasks / Goals for This Session</label>
              <textarea
                id="book-goals"
                className="textarea"
                rows={3}
                required
                value={hodRequestNote}
                onChange={(e) => setHodRequestNote(e.target.value)}
                placeholder="Write 3–4 short bullet points of what your team wants to solve..."
              />
            </div>
          </div>

          <div className="panel-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent" disabled={itAdminLocked || Boolean(blockedEntry)}>
              Submit Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
