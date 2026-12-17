import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MONTHS } from './data/initialData';
import { usePortalStore } from './hooks/usePortalStore';
import { CalendarView } from './components/CalendarView';
import { DepartmentsView } from './components/DepartmentsView';
import { SessionDrawer } from './components/SessionDrawer';
import { BookSessionModal } from './components/BookSessionModal';
import { DeployGuideModal } from './components/DeployGuideModal';

const MANTHAN_PIN = import.meta.env.VITE_MANTHAN_PIN || '2012';

function computeMonthBuckets(monthObj, sessions) {
  const mSessions = sessions.filter((s) => s.month === monthObj.id && s.bookingStatus !== 'Open Slot');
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
  const parts = [];
  if (q.mainInPerson > 0) parts.push(`${left.mainInPerson}/${q.mainInPerson} Main In-Person`);
  if (q.mainOnline > 0) parts.push(`${left.mainOnline}/${q.mainOnline} Main Online`);
  if (q.supportInPerson > 0) parts.push(`${left.supportInPerson}/${q.supportInPerson} Support In-Person`);
  if (q.supportOnline > 0) parts.push(`${left.supportOnline}/${q.supportOnline} Support Online`);
  return { used, left, parts };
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

  const stats = useMemo(() => {
    const totalPlanned = MONTHS.reduce((acc, m) => acc + m.plannedTotal, 0);
    const completed = sessions.filter((s) => s.bookingStatus === 'Completed');
    const totalDone = completed.length;
    const mainDone = completed.filter((s) => (s.sessionKind || 'Main Session') === 'Main Session').length;
    const supportDone = completed.filter((s) => s.sessionKind === 'Support Session').length;
    const totalScheduled = sessions.filter(
      (s) => s.bookingStatus === 'Confirmed' || s.bookingStatus === 'HOD Requested'
    ).length;
    const monthSessions = sessions.filter((s) => s.month === activeMonth.id);
    const monthDone = monthSessions.filter((s) => s.bookingStatus === 'Completed').length;
    const monthScheduled = monthSessions.filter(
      (s) => s.bookingStatus === 'Confirmed' || s.bookingStatus === 'HOD Requested'
    ).length;
    const activeBuckets = computeMonthBuckets(activeMonth, sessions);
    return {
      totalPlanned,
      totalDone,
      mainDone,
      supportDone,
      totalScheduled,
      totalRemaining: Math.max(0, totalPlanned - totalDone),
      monthDone,
      monthScheduled,
      activeBuckets,
      pctDone: Math.round((totalDone / totalPlanned) * 100),
    };
  }, [sessions, activeMonth]);

  const [showPlanBreakdown, setShowPlanBreakdown] = useState(false);

  const handleOpenQuickBookDate = (dateStr) => {
    setBookingPrefillSlot(null);
    setBookingPrefillDate(dateStr);
    setBookingModalOpen(true);
  };

  const handleOpenBookingForDept = (deptId) => {
    setBookingPrefillSlot({
      deptId,
      date: `${activeMonthId}-13`,
      mode: deptId === 'it-admin' || activeMonthId === '2027-03' ? 'Online' : 'In-Person',
      durationHours: deptId === 'it-admin' ? 4 : 3.5,
      time: deptId === 'it-admin' ? '10:30 – 14:30' : '14:00 – 17:30',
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
        {/* Compact 3-Month Plan & Done Tally Bar */}
        <section className="plan-tally-bar">
          <div className="plan-tally-main">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                3-Month Plan: {stats.totalPlanned} Sessions
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                (Main: {stats.mainDone}/24 · Support: {stats.supportDone}/15 · IT &amp; Admin scheduled separately)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-completed">
                  Done: {stats.totalDone} / {stats.totalPlanned}
                </span>
                <div className="tally-progress-track" title={`${stats.pctDone}% done`}>
                  <div className="tally-progress-fill" style={{ width: `${stats.pctDone}%` }} />
                </div>
              </div>
              <span className="badge badge-confirmed">
                {stats.totalScheduled} Scheduled
              </span>
              <span className="badge badge-unrated">
                {stats.totalRemaining} Left
              </span>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: '3px 8px', fontSize: 12 }}
                onClick={() => setShowPlanBreakdown(!showPlanBreakdown)}
              >
                {showPlanBreakdown ? 'Hide Plan' : 'View Month Plan'}
              </button>
            </div>
          </div>

          <div className="plan-tally-sub">
            <strong>{activeMonth.shortLabel} Remaining:</strong>{' '}
            {stats.activeBuckets.parts.join(' · ')}
            <span style={{ color: 'var(--text-soft)' }}>
              {' '}({stats.monthDone} done · {stats.monthScheduled} booked of {activeMonth.plannedTotal})
            </span>
          </div>

          {showPlanBreakdown && (
            <div className="plan-breakdown-grid">
              {MONTHS.map((m) => {
                const mList = sessions.filter((s) => s.month === m.id);
                const mDone = mList.filter((s) => s.bookingStatus === 'Completed').length;
                const mBuckets = computeMonthBuckets(m, sessions);
                return (
                  <div key={m.id} className="plan-breakdown-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>{m.label}</strong>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>
                        {mDone} / {m.plannedTotal} done
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {m.modeSummary} · {m.planText}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text)', fontWeight: 600, marginTop: 4 }}>
                      Left to book: {mBuckets.parts.join(' · ')}
                    </div>
                  </div>
                );
              })}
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
          key={`${bookingPrefillDate}-${bookingPrefillSlot?.deptId || 'default'}`}
          departments={departments}
          unavailableDates={unavailableDates}
          sessions={sessions}
          roleMode={roleMode}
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
