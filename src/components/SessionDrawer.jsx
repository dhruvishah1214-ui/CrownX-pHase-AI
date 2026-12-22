import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  Calendar,
  Users,
  FileText,
  Sparkles,
  ShieldCheck,
  Trash2,
  Send,
  Download,
} from 'lucide-react';
import { ModeBadge, StatusBadge, ConfidenceBadge } from './Badges';
import { formatNiceDate } from '../utils/date';
import { getSessionKindLabel } from '../data/initialData';

function parseTimeRange(dateStr, timeStr) {
  const clean = (timeStr || '14:00 – 17:30').replace(/\s+/g, '');
  const parts = clean.split(/[–-]/);
  const startHM = /^\d{1,2}:\d{2}$/.test(parts[0] || '') ? parts[0].padStart(5, '0') : '14:00';
  const endHM = /^\d{1,2}:\d{2}$/.test(parts[1] || '') ? parts[1].padStart(5, '0') : '17:30';

  const startLocal = `${dateStr}T${startHM}:00+05:30`;
  const endLocal = `${dateStr}T${endHM}:00+05:30`;

  const startUtc = new Date(startLocal).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const endUtc = new Date(endLocal).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const startIsoNoTz = `${dateStr}T${startHM}:00`;
  const endIsoNoTz = `${dateStr}T${endHM}:00`;

  return { startUtc, endUtc, startIsoNoTz, endIsoNoTz };
}

export function SessionDrawer({
  session,
  departments,
  roleMode,
  onClose,
  onUpdateSession,
  onDeleteSession,
}) {
  const [title, setTitle] = useState(session.title || '');
  const [date, setDate] = useState(session.date || '');
  const [time, setTime] = useState(session.time || '');
  const [mode, setMode] = useState(session.mode || 'Online');
  const [sessionKind, setSessionKind] = useState(session.sessionKind || 'Main Session');
  const [bookingStatus, setBookingStatus] = useState(session.bookingStatus || 'Confirmed');
  const [scopeWritten, setScopeWritten] = useState(session.scopeWritten || '');
  const [completedSummary, setCompletedSummary] = useState(session.completedSummary || '');
  const [deliverableLink, setDeliverableLink] = useState(session.deliverableLink || '');
  const [phazeConfidence, setPhazeConfidence] = useState(session.phazeConfidence || 'Not Rated');
  const [hodRequestNote, setHodRequestNote] = useState(session.hodRequestNote || '');
  const [attendees, setAttendees] = useState(session.attendees || '');
  const [attendeeEmails, setAttendeeEmails] = useState(session.attendeeEmails || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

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

  const dept = departments.find((d) => d.id === session.deptId);
  const canEditManthan = roleMode === 'manthan';
  const canRemove = true;
  const canEditSchedule = true;

  const handleSave = (overrideStatus) => {
    const scheduleChanged =
      date !== session.date || time !== session.time || mode !== session.mode;
    const nextStatus =
      overrideStatus ||
      (roleMode === 'hod' && scheduleChanged && bookingStatus === 'Confirmed'
        ? 'HOD Requested'
        : bookingStatus);

    onUpdateSession(session.id, {
      title: title.trim() || session.title,
      date,
      month: date.slice(0, 7),
      time,
      mode,
      sessionKind,
      lead: sessionKind === 'Support Session' ? 'Phaze AI Team' : 'Manthan Jethwani',
      bookingStatus: nextStatus,
      scopeWritten,
      completedSummary,
      deliverableLink,
      phazeConfidence,
      hodRequestNote,
      attendees,
      attendeeEmails,
    });
    setBookingStatus(nextStatus);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const buildInviteDetails = () => {
    const subject = `Crown Vet × Phaze AI — ${title || session.title}`;
    const location = mode === 'In-Person' ? 'Crown Vet Head Office' : 'Online Video Call';
    const body = [
      `Department: ${dept?.name || ''}`,
      `Mode: ${mode}`,
      attendees ? `Attendees: ${attendees}` : '',
      hodRequestNote ? `Goals: ${hodRequestNote}` : '',
      scopeWritten ? `Scope: ${scopeWritten}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const emails = attendeeEmails
      .split(/[,;\s]+/)
      .map((e) => e.trim())
      .filter((e) => e.includes('@'));
    const times = parseTimeRange(date, time);
    return { subject, location, body, emails, ...times };
  };

  const handleGoogleInvite = () => {
    const { subject, location, body, emails, startUtc, endUtc } = buildInviteDetails();
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: subject,
      dates: `${startUtc}/${endUtc}`,
      details: body,
      location,
    });
    if (emails.length) params.set('add', emails.join(','));
    window.open(`https://calendar.google.com/calendar/render?${params.toString()}`, '_blank', 'noopener');
  };

  const handleOutlookInvite = () => {
    const { subject, location, body, emails, startIsoNoTz, endIsoNoTz } = buildInviteDetails();
    const params = new URLSearchParams({
      subject,
      startdt: startIsoNoTz,
      enddt: endIsoNoTz,
      body,
      location,
    });
    if (emails.length) params.set('to', emails.join(','));
    window.open(`https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`, '_blank', 'noopener');
  };

  const handleDownloadIcs = () => {
    const { subject, location, body, emails, startUtc, endUtc } = buildInviteDetails();
    const attendeeLines = emails.map((e) => `ATTENDEE;RSVP=TRUE:mailto:${e}`);
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Crown Vet x Phaze AI//Portal//EN',
      'METHOD:REQUEST',
      'BEGIN:VEVENT',
      `UID:${session.id}@crownvet-phaze.local`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}`,
      `DTSTART:${startUtc}`,
      `DTEND:${endUtc}`,
      `SUMMARY:${subject}`,
      `LOCATION:${location}`,
      `DESCRIPTION:${body.replace(/\n/g, '\\n')}`,
      ...attendeeLines,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${date}-${(dept?.shortName || 'session').toLowerCase().replace(/\s+/g, '-')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-session-title"
      onClick={onClose}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="badge" style={{ background: dept?.bg, color: dept?.color }}>
                {dept?.shortName || dept?.name}
              </span>
              <span className="badge" style={{ background: 'var(--surface-muted)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                {getSessionKindLabel(sessionKind)}
              </span>
              <ModeBadge mode={session.mode} />
              <StatusBadge status={session.bookingStatus} />
            </div>
            <h3 id="drawer-session-title" style={{ fontSize: 17 }}>{session.title}</h3>
            <div style={{ fontSize: 12.5, color: 'var(--text-soft)' }}>
              <Calendar size={12} style={{ display: 'inline', marginRight: 4 }} />
              {formatNiceDate(session.date)} · {session.time}
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="panel-body">
          {/* Schedule, Reschedule & Send Invite Box */}
          <div className="section-box" style={{ background: '#ffffff' }}>
            <strong style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Calendar size={14} /> Session Details &amp; Send Invite
            </strong>
            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="sess-title">Session Title</label>
                <input id="sess-title" className="input" value={title} disabled={!canEditSchedule} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="sess-kind">Session Type</label>
                <select id="sess-kind" className="select" value={sessionKind} disabled={!canEditSchedule} onChange={(e) => setSessionKind(e.target.value)}>
                  <option value="Main Session">Main Session (3–4h)</option>
                  <option value="Support Session">Support Session (2h)</option>
                  <option value="Carry-Forward">Carry-Forward Session</option>
                </select>
              </div>
            </div>
            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="sess-date">Date</label>
                <input id="sess-date" type="date" className="input" min="2027-01-01" max="2027-03-31" value={date} disabled={!canEditSchedule} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="sess-time">Time &amp; Mode</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input id="sess-time" className="input" style={{ minWidth: 0, flex: 1 }} value={time} disabled={!canEditSchedule} onChange={(e) => setTime(e.target.value)} />
                  <select aria-label="Delivery Mode" className="select" style={{ width: 120, flexShrink: 0 }} value={mode} disabled={!canEditSchedule} onChange={(e) => setMode(e.target.value)}>
                    <option value="In-Person">In-Person</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sess-emails">Attendee Emails (for direct invite)</label>
              <input
                id="sess-emails"
                className="input"
                value={attendeeEmails}
                onChange={(e) => setAttendeeEmails(e.target.value)}
                placeholder="e.g., rochelle@crown.vet, manthan@phazeai.com"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, paddingTop: 2 }}>
              <button type="button" className="btn btn-accent btn-sm" onClick={handleOutlookInvite}>
                <Send size={12} /> Outlook
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleGoogleInvite}>
                <Calendar size={12} /> Google Cal
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadIcs}>
                <Download size={12} /> .ics File
              </button>
            </div>
          </div>

          {/* HOD Box */}
          <div className="section-box">
            <strong style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={14} /> HOD Goals &amp; Attendees
            </strong>

            <div className="field-group">
              <label className="field-label" htmlFor="sess-attendees">Attendees</label>
              <input id="sess-attendees" className="input" value={attendees} onChange={(e) => setAttendees(e.target.value)} placeholder="Names of team members" />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sess-goals">What Team Needs Covered</label>
              <textarea
                id="sess-goals"
                className="textarea"
                rows={2}
                value={hodRequestNote}
                onChange={(e) => setHodRequestNote(e.target.value)}
              />
            </div>
          </div>

          {/* Manthan Box */}
          <div className="section-box" style={{ background: '#ffffff', borderColor: canEditManthan ? '#1d4ed8' : 'var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} /> Manthan: Scope, Completed &amp; Confidence
              </strong>
              <ConfidenceBadge level={phazeConfidence} />
            </div>

            {!canEditManthan && (
              <div style={{ fontSize: 11.5, color: 'var(--text-soft)' }}>
                Switch to <strong>Manthan</strong> at the top to approve slots, write scope, or mark completed.
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="sess-scope">Scope Written</label>
              <textarea
                id="sess-scope"
                className="textarea"
                rows={2}
                disabled={!canEditManthan}
                value={scopeWritten}
                onChange={(e) => setScopeWritten(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sess-completed">What Was Completed</label>
              <textarea
                id="sess-completed"
                className="textarea"
                rows={2}
                disabled={!canEditManthan}
                value={completedSummary}
                onChange={(e) => setCompletedSummary(e.target.value)}
                placeholder="Completed workflows / blockers..."
              />
            </div>

            <div className="two-col">
              <div className="field-group">
                <label className="field-label" htmlFor="sess-status">Status</label>
                <select
                  id="sess-status"
                  className="select"
                  disabled={!canEditManthan}
                  value={bookingStatus}
                  onChange={(e) => setBookingStatus(e.target.value)}
                >
                  <option value="HOD Requested">HOD Requested</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="sess-conf">Confidence</label>
                <select id="sess-conf" className="select" disabled={!canEditManthan} value={phazeConfidence} onChange={(e) => setPhazeConfidence(e.target.value)}>
                  <option value="Not Rated">Not Rated</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Needs Attention">Needs Attention</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sess-link">Prompt / App Link</label>
              <input id="sess-link" className="input" disabled={!canEditManthan} value={deliverableLink} onChange={(e) => setDeliverableLink(e.target.value)} placeholder="https://..." />
            </div>

            {canEditManthan && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {bookingStatus === 'HOD Requested' && (
                  <button type="button" className="btn btn-accent btn-sm" onClick={() => handleSave('Confirmed')}>
                    <CheckCircle2 size={14} /> Confirm Slot
                  </button>
                )}
                {bookingStatus !== 'Completed' ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSave('Completed')}>
                    <Sparkles size={14} /> Mark Completed
                  </button>
                ) : (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleSave('Confirmed')}>
                    Revert to Confirmed
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="panel-footer">
          {canRemove && !confirmDelete && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ color: 'var(--red)', borderColor: '#fecaca', marginRight: 'auto' }}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={13} /> Remove Appointment
            </button>
          )}
          {canRemove && confirmDelete && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginRight: 'auto' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--red)' }}>Remove?</span>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: '#dc2626', color: '#fff' }}
                onClick={() => {
                  onDeleteSession(session.id);
                  onClose();
                }}
              >
                Confirm
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmDelete(false)}
              >
                No
              </button>
            </div>
          )}
          {savedNotice && (
            <span style={{ fontSize: 12.5, color: 'var(--green)', fontWeight: 600 }}>
              ✓ Saved
            </span>
          )}
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={() => handleSave()}>
            <FileText size={14} /> Save
          </button>
        </div>
      </div>
    </div>
  );
}
