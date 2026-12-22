import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MONTHS, CARRY_FORWARD_QUOTA } from './data/initialData';
import { usePortalStore } from './hooks/usePortalStore';
import { CalendarView } from './components/CalendarView';
import { DepartmentsView } from './components/DepartmentsView';
import { SessionDrawer } from './components/SessionDrawer';
import { BookSessionModal } from './components/BookSessionModal';
import { DeployGuideModal } from './components/DeployGuideModal';

const MANTHAN_PIN = import.meta.env.VITE_MANTHAN_PIN || '2012';

function computeMonthStats(monthObj, sessions) {
  const mSessions = sessions.filter(
    (s) =>
      s.month === monthObj.id &&
      s.bookingStatus !== 'Open Slot' &&
      s.sessionKind !== 'Carry-Forward'
  );
  const requested = mSessions.filter((s) => s.bookingStatus === 'HOD Requested').length;
  const confirmed = mSessions.filter((s) => s.bookingStatus === 'Confirmed').length;
  const done = mSessions.filter((s) => s.bookingStatus === 'Completed').length;

  const isMain = (s) => (s.sessionKind || 'Main Session') !== 'Support Session';
  const used = {
    mainInPerson: mSessions.filter((s) => isMain(s) && s.mode === 'In-Person').length,
    mainOnline: mSessions.filter((s) => isMain(s) && s.mode === 'Online').length,
    supportInPerson: mSessions.filter((s) => !isMain(s) && s.mode === 'In-Person').length,
    supportOnline: mSessions.filter((s) => !isMain(s) && s.mode === 'Online').length,
  };
  const q = monthObj.quotas;
  const left = {
    mainInPerson: Math.max(0, q.mainInPerson - used.mainInPerson),
    mainOnline: Math.max(0, q.mainOnline - used.mainOnline),
    supportInPerson: Math.max(0, q.supportInPerson - used.supportInPerson),
    supportOnline: Math.max(0, q.supportOnline - used.supportOnline),
  };
  const remainingTotal = Math.max(0, monthObj.plannedTotal - (requested + confirmed + done));
  const leftParts = [];
  if (q.mainInPerson > 0) leftParts.push(`${left.mainInPerson} Main In-Person`);
  if (q.mainOnline > 0) leftParts.push(`${left.mainOnline} Main Online`);
  if (q.supportInPerson > 0) leftParts.push(`${left.supportInPerson} Support In-Person`);
  if (q.supportOnline > 0) leftParts.push(`${left.supportOnline} Support Online`);

  return { requested, confirmed, done, remainingTotal, leftParts };
}

function computeCarryForwardStats(sessions) {
  const cfSessions = sessions.filter(
    (s) => s.bookingStatus !== 'Open Slot' && s.sessionKind === 'Carry-Forward'
  );
  const requested = cfSessions.filter((s) => s.bookingStatus === 'HOD Requested').length;
  const confirmed = cfSessions.filter((s) => s.bookingStatus === 'Confirmed').length;
  const done = cfSessions.filter((s) => s.bookingStatus === 'Completed').length;
  const remainingTotal = Math.max(0, CARRY_FORWARD_QUOTA.plannedTotal - (requested + confirmed + done));
  return {
    planned: CARRY_FORWARD_QUOTA.plannedTotal,
    requested,
    confirmed,
    done,
    remainingTotal,
    firstMonth: cfSessions[0]?.month || null,
  };
}

export default function App() {
  const {
    departments,
    requirements,
    sessions,
    unavailableDates,
    syncState,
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
  } = usePortalStore();

  const [roleMode, setRoleMode] = useState('hod'); // 'hod' | 'manthan'
  const [manthanUnlocked, setManthanUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const [activeTab, setActiveTab] = useState('calendar'); // 'calendar' | 'departments'
  const [activeMonthId, setActiveMonthId] = useState('2027-01');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [showTrackerTable, setShowTrackerTable] = useState(true);

  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingPrefillDate, setBookingPrefillDate] = useState('2027-01-13');
  const [bookingPrefillSlot, setBookingPrefillSlot] = useState(null);
  const [deployModalOpen, setDeployModalOpen] = useState(false);

  const activeMonth = useMemo(
    () => MONTHS.find((m) => m.id === activeMonthId) || MONTHS[0],
    [activeMonthId]
  );

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  const pendingRequests = useMemo(
    () => sessions.filter((s) => s.bookingStatus === 'HOD Requested'),
    [sessions]
  );

  const trackerRows = useMemo(() => {
    const rows = MONTHS.map((m) => ({
      month: m,
      ...computeMonthStats(m, sessions),
    }));
    const carryForward = computeCarryForwardStats(sessions);
    const monthTotals = rows.reduce(
      (acc, r) => ({
        planned: acc.planned + r.month.plannedTotal,
        requested: acc.requested + r.requested,
        confirmed: acc.confirmed + r.confirmed,
        done: acc.done + r.done,
        remainingTotal: acc.remainingTotal + r.remainingTotal,
      }),
      { planned: 0, requested: 0, confirmed: 0, done: 0, remainingTotal: 0 }
    );
    const totals = {
      planned: monthTotals.planned + carryForward.planned,
      requested: monthTotals.requested + carryForward.requested,
      confirmed: monthTotals.confirmed + carryForward.confirmed,
      done: monthTotals.done + carryForward.done,
      remainingTotal: monthTotals.remainingTotal + carryForward.remainingTotal,
    };
    return { rows, carryForward, totals };
  }, [sessions]);

  const handleOpenQuickBookDate = (dateStr) => {
    setBookingPrefillSlot(null);
    setBookingPrefillDate(dateStr);
    setBookingModalOpen(true);
  };

  const handleOpenBookingForDept = (deptId) => {
    setBookingPrefillSlot({
      deptId,
      date: `${activeMonthId}-13`,
      mode: activeMonthId === '2027-03' ? 'Online' : 'In-Person',
      durationHours: 3.5,
      time: '14:00 – 17:30',
    });
    setBookingModalOpen(true);
  };

  const handleSelectManthan = () => {
    if (manthanUnlocked) {
      setRoleMode('manthan');
      return;
    }
    setPinInput('');
    setPinError(false);
    setPinModalOpen(true);
  };

  const handlePinSubmit = (e) => {
    e.preventDefault();
    if (pinInput.trim() === MANTHAN_PIN) {
      setManthanUnlocked(true);
      setRoleMode('manthan');
      setPinModalOpen(false);
    } else {
      setPinError(true);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-block">
            <div className="brand-mark">CV×P</div>
            <div>
              <div className="brand-title">Crown Vet × Phaze AI</div>
              <div className="brand-subtitle">Jan–Mar 2027 Training Plan</div>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="role-switcher" title="Switch View">
              <button
                className={`role-btn ${roleMode === 'hod' ? 'active' : ''}`}
                onClick={() => setRoleMode('hod')}
              >
                <ClipboardList size={13} /> HOD
              </button>
              <button
                className={`role-btn ${roleMode === 'manthan' ? 'manthan-active' : ''}`}
                onClick={handleSelectManthan}
              >
                <ShieldCheck size={13} /> Manthan
              </button>
            </div>

            <button
              className="btn btn-accent"
              onClick={() => {
                setBookingPrefillSlot(null);
                setBookingPrefillDate(`${activeMonthId}-13`);
                setBookingModalOpen(true);
              }}
            >
              <CalendarPlus size={15} /> Book Session
            </button>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setDeployModalOpen(true)}
            >
              <Database size={13} />
              {syncState === 'supabase' ? 'Live' : 'Share'}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container" style={{ gap: 14 }}>
        {/* Single Unified 3-Month Session Tracker Table */}
        <section className="tracker-card">
          <div className="tracker-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13.5, color: 'var(--text)' }}>
                Session Tracker ({trackerRows.totals.done} / {trackerRows.totals.planned} Done)
              </strong>
              <span style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                24 Main · 15 Support · 1 Carry-Forward
              </span>
            </div>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setShowTrackerTable(!showTrackerTable)}
            >
              {showTrackerTable ? (
                <>Hide Table <ChevronUp size={14} /></>
              ) : (
                <>Show Table <ChevronDown size={14} /></>
              )}
            </button>
          </div>

          {showTrackerTable && (
            <div style={{ overflowX: 'auto' }}>
              <table className="tracker-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Plan</th>
                    <th className="num-col">Requested</th>
                    <th className="num-col">Confirmed</th>
                    <th className="num-col">Done</th>
                    <th>Unbooked Left</th>
                  </tr>
                </thead>
                <tbody>
                  {trackerRows.rows.map((r) => (
                    <tr
                      key={r.month.id}
                      className={activeMonthId === r.month.id ? 'tracker-row-active' : ''}
                      onClick={() => {
                        setActiveMonthId(r.month.id);
                        setActiveTab('calendar');
                      }}
                    >
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{r.month.shortLabel}</td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        <strong>{r.month.plannedTotal}</strong> · {r.month.planText}
                      </td>
                      <td className="num-col">
                        <span style={{ color: r.requested > 0 ? 'var(--amber)' : 'var(--text-soft)', fontWeight: 700 }}>
                          {r.requested}
                        </span>
                      </td>
                      <td className="num-col">
                        <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{r.confirmed}</span>
                      </td>
                      <td className="num-col">
                        <span style={{ color: 'var(--green)', fontWeight: 700 }}>{r.done}</span>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        <strong>{r.remainingTotal}</strong>{' '}
                        <span style={{ fontSize: 11.5, color: 'var(--text-soft)' }}>
                          ({r.leftParts.join(' · ')})
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr
                    onClick={() => {
                      if (trackerRows.carryForward.remainingTotal > 0) {
                        setBookingPrefillSlot({
                          deptId: 'hr',
                          date: `${activeMonthId}-13`,
                          sessionKind: 'Carry-Forward',
                          mode: activeMonthId === '2027-03' ? 'Online' : 'In-Person',
                          durationHours: 3.5,
                          time: '14:00 – 17:30',
                        });
                        setBookingModalOpen(true);
                      } else if (trackerRows.carryForward.firstMonth) {
                        setActiveMonthId(trackerRows.carryForward.firstMonth);
                        setActiveTab('calendar');
                      }
                    }}
                  >
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{CARRY_FORWARD_QUOTA.shortLabel}</td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      <strong>{CARRY_FORWARD_QUOTA.plannedTotal}</strong> · {CARRY_FORWARD_QUOTA.planText}
                    </td>
                    <td className="num-col">
                      <span style={{ color: trackerRows.carryForward.requested > 0 ? 'var(--amber)' : 'var(--text-soft)', fontWeight: 700 }}>
                        {trackerRows.carryForward.requested}
                      </span>
                    </td>
                    <td className="num-col">
                      <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{trackerRows.carryForward.confirmed}</span>
                    </td>
                    <td className="num-col">
                      <span style={{ color: 'var(--green)', fontWeight: 700 }}>{trackerRows.carryForward.done}</span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      <strong>{trackerRows.carryForward.remainingTotal}</strong>{' '}
                      <span style={{ fontSize: 11.5, color: 'var(--text-soft)' }}>
                        ({trackerRows.carryForward.remainingTotal} Carry-Forward)
                      </span>
                    </td>
                  </tr>
                  <tr className="tracker-total-row">
                    <td>Total</td>
                    <td>{trackerRows.totals.planned} Sessions (24 Main · 15 Support + 1 Carry-Forward)</td>
                    <td className="num-col">{trackerRows.totals.requested}</td>
                    <td className="num-col">{trackerRows.totals.confirmed}</td>
                    <td className="num-col">{trackerRows.totals.done}</td>
                    <td>{trackerRows.totals.remainingTotal} unbooked</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="nav-tabs-bar">
          <div className="nav-tabs">
            <button
              className={`nav-tab ${activeTab === 'calendar' ? 'active' : ''}`}
              onClick={() => setActiveTab('calendar')}
            >
              <Calendar size={15} /> Calendar
            </button>
            <button
              className={`nav-tab ${activeTab === 'departments' ? 'active' : ''}`}
              onClick={() => setActiveTab('departments')}
            >
              <Layers size={15} /> Departments ({departments.length})
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 6, flexWrap: 'wrap' }}>
            {pendingRequests.length > 0 && (
              <span className="count-pill">{pendingRequests.length} waiting confirmation</span>
            )}
            {activeTab === 'calendar' && (
              <div className="role-switcher">
                {MONTHS.map((m) => (
                  <button
                    key={m.id}
                    className={`role-btn ${activeMonthId === m.id ? 'active' : ''}`}
                    onClick={() => setActiveMonthId(m.id)}
                  >
                    {m.shortLabel}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {roleMode === 'manthan' && pendingRequests.length > 0 && activeTab === 'calendar' && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              borderRadius: 10,
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: 12.5, color: '#92400e' }}>
              <strong>{pendingRequests.length} HOD request(s) to confirm:</strong>{' '}
              {pendingRequests.map((r) => r.title).join(' · ')}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {pendingRequests.map((r) => (
                <button
                  key={r.id}
                  className="btn btn-accent btn-sm"
                  onClick={() => updateSession(r.id, { bookingStatus: 'Confirmed' })}
                >
                  <CheckCircle2 size={12} /> Confirm {r.date.slice(5)}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            activeMonth={activeMonth}
            sessions={sessions}
            unavailableDates={unavailableDates}
            departments={departments}
            roleMode={roleMode}
            deptFilter={deptFilter}
            setDeptFilter={setDeptFilter}
            modeFilter={modeFilter}
            setModeFilter={setModeFilter}
            onSelectSession={(s) => setSelectedSessionId(s.id)}
            onQuickBookDate={handleOpenQuickBookDate}
            onAddUnavailableDate={addUnavailableDate}
            onRemoveUnavailableDate={removeUnavailableDate}
          />
        )}

        {activeTab === 'departments' && (
          <DepartmentsView
            departments={departments}
            requirements={requirements}
            sessions={sessions}
            roleMode={roleMode}
            onAddRequirement={addRequirement}
            onRestoreRequirement={restoreRequirement}
            onUpdateRequirement={updateRequirement}
            onDeleteRequirement={deleteRequirement}
            onUpdateDepartment={updateDepartment}
            onOpenBookingForDept={handleOpenBookingForDept}
            onSelectSession={(s) => setSelectedSessionId(s.id)}
          />
        )}
      </main>

      {selectedSession && (
        <SessionDrawer
          key={selectedSession.id}
          session={selectedSession}
          departments={departments}
          roleMode={roleMode}
          onClose={() => setSelectedSessionId(null)}
          onUpdateSession={updateSession}
          onDeleteSession={(id) => {
            deleteSession(id);
            setSelectedSessionId(null);
          }}
        />
      )}

      {bookingModalOpen && (
        <BookSessionModal
          key={`${bookingPrefillDate}-${bookingPrefillSlot?.deptId || 'default'}-${bookingPrefillSlot?.sessionKind || 'main'}`}
          departments={departments}
          unavailableDates={unavailableDates}
          sessions={sessions}
          prefillDate={bookingPrefillDate}
          prefillSlot={bookingPrefillSlot}
          onClose={() => setBookingModalOpen(false)}
          onSubmitBooking={createOrBookSession}
        />
      )}

      <DeployGuideModal
        isOpen={deployModalOpen}
        onClose={() => setDeployModalOpen(false)}
        portalData={{ departments, requirements, sessions, unavailableDates }}
        onImportJson={importPortalJson}
        onResetDemo={resetDemoData}
      />

      {pinModalOpen && (
        <div
          className="overlay-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-modal-title"
          onClick={() => setPinModalOpen(false)}
        >
          <div className="modal-panel" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h3 id="pin-modal-title" style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={16} /> Switch to Manthan Mode
              </h3>
              <button className="btn btn-ghost btn-sm" aria-label="Close" onClick={() => setPinModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handlePinSubmit}>
              <div className="panel-body">
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-soft)' }}>
                  Enter passcode to unlock slot confirmations, unavailable date blocking, and scope edits.
                </p>
                <div className="field-group">
                  <label className="field-label" htmlFor="manthan-pin-input">Passcode</label>
                  <input
                    id="manthan-pin-input"
                    type="password"
                    autoFocus
                    className="input"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setPinError(false);
                    }}
                    placeholder="Enter passcode"
                  />
                </div>
                {pinError && (
                  <div style={{ fontSize: 12, color: 'var(--red)', fontWeight: 600 }}>
                    Incorrect passcode. Please try again.
                  </div>
                )}
              </div>
              <div className="panel-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setPinModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Unlock Manthan Mode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
