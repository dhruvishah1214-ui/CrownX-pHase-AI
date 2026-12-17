import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, List, Plus, Ban, X } from 'lucide-react';
import { ModeBadge, StatusBadge, ConfidenceBadge } from './Badges';
import { formatNiceDate } from '../utils/date';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ outside: true, key: `pre-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const dateStr = `${year}-${mm}-${dd}`;
    const dow = new Date(year, monthIndex, day).getDay();
    cells.push({
      outside: false,
      day,
      dateStr,
      isWeekend: dow === 0 || dow === 6,
      key: dateStr,
    });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let i = 0; i < trailing; i++) {
    cells.push({ outside: true, key: `post-${i}` });
  }
  return cells;
}

export function CalendarView({
  activeMonth,
  sessions,
  unavailableDates,
  departments,
  roleMode,
  deptFilter,
  setDeptFilter,
  modeFilter,
  setModeFilter,
  onSelectSession,
  onQuickBookDate,
  onAddUnavailableDate,
  onRemoveUnavailableDate,
}) {
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'calendar'
  );
  const [blockNote, setBlockNote] = useState('Unavailable');

  const deptMap = useMemo(() => {
    const map = {};
    departments.forEach((d) => {
      map[d.id] = d;
    });
    return map;
  }, [departments]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (s.month !== activeMonth.id) return false;
      if (deptFilter !== 'all' && s.deptId !== deptFilter) return false;
      if (modeFilter !== 'all' && s.mode !== modeFilter) return false;
      return true;
    });
  }, [sessions, activeMonth.id, deptFilter, modeFilter]);

  const monthUnavailable = useMemo(
    () => unavailableDates.filter((u) => u.date.startsWith(activeMonth.id)),
    [unavailableDates, activeMonth.id]
  );

  const sessionsByDate = useMemo(() => {
    const map = {};
    filteredSessions.forEach((s) => {
      if (!map[s.date]) map[s.date] = [];
      map[s.date].push(s);
    });
    return map;
  }, [filteredSessions]);

  const unavailByDate = useMemo(() => {
    const map = {};
    monthUnavailable.forEach((u) => {
      map[u.date] = u;
    });
    return map;
  }, [monthUnavailable]);

  const cells = useMemo(
    () => buildMonthGrid(activeMonth.year, activeMonth.monthIndex),
    [activeMonth.year, activeMonth.monthIndex]
  );

  const emptyMessage =
    deptFilter === 'it-admin'
      ? 'IT & Admin slots are intentionally empty — combined online dates (2h IT + 2h Admin) will be assigned separately.'
      : `No sessions scheduled for this filter in ${activeMonth.label}.`;

  return (
    <div className="calendar-card">
      <div className="calendar-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: 16 }}>{activeMonth.label}</h3>
          <span className="badge" style={{ background: 'var(--surface-muted)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
            {activeMonth.modeSummary}
          </span>
        </div>

        <div className="filter-group">
          <select
            className="select"
            aria-label="Filter by department"
            style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            aria-label="Filter by mode"
            style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
          >
            <option value="all">All Modes</option>
            <option value="In-Person">In-Person</option>
            <option value="Online">Online</option>
          </select>

          <div className="role-switcher">
            <button
              className={`role-btn ${viewMode === 'calendar' ? 'active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              <CalendarIcon size={13} /> Calendar
            </button>
            <button
              className={`role-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={13} /> List
            </button>
          </div>
        </div>
      </div>

      {roleMode === 'manthan' && (
        <div
          style={{
            padding: '9px 18px',
            background: '#fef2f2',
            borderBottom: '1px solid #fecaca',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 12.5, color: '#991b1b' }}>
            <strong>Manthan Availability:</strong> All unmarked weekdays are open. Click <strong>Unavailable</strong> on any date to block it.
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label htmlFor="block-reason" style={{ fontSize: 12, color: '#7f1d1d', fontWeight: 600 }}>
              Reason:
            </label>
            <input
              id="block-reason"
              className="input"
              style={{ width: 150, padding: '4px 8px', fontSize: 12 }}
              value={blockNote}
              onChange={(e) => setBlockNote(e.target.value)}
              placeholder="e.g., Travelling"
            />
          </div>
        </div>
      )}

      {viewMode === 'calendar' ? (
        <>
          {filteredSessions.length === 0 && deptFilter !== 'all' && (
            <div
              style={{
                padding: '10px 18px',
                background: '#f8fafc',
                borderBottom: '1px solid var(--border)',
                fontSize: 12.5,
                color: 'var(--text-muted)',
              }}
            >
              {emptyMessage}
            </div>
          )}

          <div className="calendar-scroll">
            <div className="calendar-weekdays">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="weekday-label">
                  {wd}
                </div>
              ))}
            </div>
            <div className="calendar-grid">
              {cells.map((cell) => {
                if (cell.outside) {
                  return <div key={cell.key} className="calendar-cell outside" />;
                }
                const daySessions = sessionsByDate[cell.dateStr] || [];
                const blocked = unavailByDate[cell.dateStr];

                return (
                  <div
                    key={cell.key}
                    className={`calendar-cell ${cell.isWeekend ? 'weekend' : ''} ${blocked ? 'blocked-day' : ''}`}
                  >
                    <div className="cell-top">
                      <span className="cell-day">{cell.day}</span>
                      {roleMode === 'manthan' ? (
                        blocked ? (
                          <button
                            className="cell-add-btn"
                            style={{ color: '#0f766e', borderColor: '#5eead4' }}
                            onClick={() => onRemoveUnavailableDate(blocked.id)}
                          >
                            Unblock
                          </button>
                        ) : (
                          <button
                            className="cell-add-btn"
                            style={{ color: '#b91c1c', borderColor: '#fca5a5' }}
                            onClick={() =>
                              onAddUnavailableDate({
                                date: cell.dateStr,
                                note: blockNote,
                              })
                            }
                          >
                            <Ban size={10} style={{ display: 'inline' }} /> Unavailable
                          </button>
                        )
                      ) : (
                        !blocked && (
                          <button
                            className="cell-add-btn"
                            onClick={() => onQuickBookDate(cell.dateStr)}
                          >
                            <Plus size={10} style={{ display: 'inline' }} /> Book
                          </button>
                        )
                      )}
                    </div>

                    {blocked && (
                      <div className="unavail-pill">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, color: '#991b1b', whiteSpace: 'nowrap' }}>
                            <Ban size={10} /> Unavailable
                          </span>
                          {roleMode === 'manthan' && (
                            <button
                              className="unavail-remove-btn"
                              aria-label="Unblock date"
                              title="Unblock date"
                              onClick={() => onRemoveUnavailableDate(blocked.id)}
                            >
                              <X size={10} />
                            </button>
                          )}
                        </div>
                        {blocked.note && blocked.note !== 'Unavailable' && (
                          <div style={{ fontSize: 10.5, color: '#7f1d1d', lineHeight: 1.25 }}>{blocked.note}</div>
                        )}
                      </div>
                    )}

                    {daySessions.map((s) => {
                      const dept = deptMap[s.deptId];
                      const statusClass =
                        s.bookingStatus === 'HOD Requested'
                          ? 'status-requested'
                          : s.bookingStatus === 'Completed'
                          ? 'status-completed'
                          : '';
                      const modeClass = s.mode === 'In-Person' ? 'mode-inperson' : 'mode-online';

                      return (
                        <button
                          key={s.id}
                          className={`session-pill ${modeClass} ${statusClass}`}
                          onClick={() => onSelectSession(s)}
                        >
                          <div className="pill-meta">
                            <span style={{ color: dept?.color || '#334155' }}>
                              {s.time.split(' ')[0]} · {s.sessionKind === 'Support Session' ? 'Support' : s.mode}
                            </span>
                            <span>
                              {s.bookingStatus === 'HOD Requested'
                                ? 'Req'
                                : s.bookingStatus === 'Completed'
                                ? 'Done'
                                : ''}
                            </span>
                          </div>
                          <div className="pill-title">{s.title}</div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              padding: '9px 18px',
              borderTop: '1px solid var(--border)',
              background: 'var(--surface-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div className="calendar-legend">
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#1d4ed8' }} /> In-Person
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#0f766e' }} /> Online
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#d97706' }} /> Requested
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#15803d' }} /> Completed
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#dc2626' }} /> Manthan Unavailable
              </span>
            </div>
            <span style={{ fontSize: 11.5, color: 'var(--text-soft)' }}>
              All unmarked dates are open · IT &amp; Admin slots reserved
            </span>
          </div>
        </>
      ) : (
        <div>
          {monthUnavailable.length > 0 && deptFilter === 'all' && (
            <div style={{ padding: '10px 16px', background: '#fef2f2', borderBottom: '1px solid #fecaca', fontSize: 12.5, color: '#991b1b' }}>
              <strong>Manthan Unavailable in {activeMonth.shortLabel}:</strong>{' '}
              {monthUnavailable.map((u) => `${formatNiceDate(u.date)}${u.note && u.note !== 'Unavailable' ? ` (${u.note})` : ''}`).join(' · ')}
            </div>
          )}

          {filteredSessions.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-soft)', fontSize: 13.5 }}>
              {emptyMessage}
            </div>
          ) : (
            <>
              {/* Desktop List Table */}
              <div className="desktop-agenda-table" style={{ overflowX: 'auto' }}>
                <table className="agenda-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Session</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Confidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSessions.map((s) => {
                      const dept = deptMap[s.deptId];
                      return (
                        <tr key={s.id} className="agenda-row" onClick={() => onSelectSession(s)}>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 700 }}>{formatNiceDate(s.date)}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>{s.time}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: dept?.color, fontSize: 12 }}>
                              {dept?.name} · {s.sessionKind === 'Support Session' ? 'Support' : 'Main'}
                            </div>
                            <div style={{ fontWeight: 600 }}>{s.title}</div>
                          </td>
                          <td><ModeBadge mode={s.mode} /></td>
                          <td><StatusBadge status={s.bookingStatus} /></td>
                          <td><ConfidenceBadge level={s.phazeConfidence} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Agenda Cards */}
              <div className="mobile-agenda-list">
                {filteredSessions.map((s) => {
                  const dept = deptMap[s.deptId];
                  return (
                    <button
                      key={s.id}
                      onClick={() => onSelectSession(s)}
                      style={{
                        textAlign: 'left',
                        background: 'var(--surface-muted)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: dept?.color }}>{dept?.shortName || dept?.name}</span>
                        <StatusBadge status={s.bookingStatus} />
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{s.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                        {formatNiceDate(s.date)} · {s.time}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="badge" style={{ background: '#ffffff', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                          {s.sessionKind === 'Support Session' ? 'Support' : 'Main'}
                        </span>
                        <ModeBadge mode={s.mode} />
                        <ConfidenceBadge level={s.phazeConfidence} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
