import React, { useMemo, useState, useRef } from 'react';
import { Plus, Trash2, CalendarPlus, Calendar, Lock, RotateCcw } from 'lucide-react';
import { ConfidenceBadge, ModeBadge, StatusBadge } from './Badges';
import { formatNiceDate } from '../utils/date';

export function DepartmentsView({
  departments,
  requirements,
  sessions,
  roleMode,
  onAddRequirement,
  onRestoreRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
  onUpdateDepartment,
  onOpenBookingForDept,
  onSelectSession,
}) {
  const [selectedDeptId, setSelectedDeptId] = useState(departments[0]?.id || 'hr');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [deletedUndo, setDeletedUndo] = useState(null);
  const undoTimerRef = useRef(null);

  const activeDept = useMemo(
    () => departments.find((d) => d.id === selectedDeptId) || departments[0],
    [departments, selectedDeptId]
  );

  const deptReqs = useMemo(
    () => requirements.filter((r) => r.deptId === activeDept?.id),
    [requirements, activeDept]
  );

  const doneCount = useMemo(
    () => deptReqs.filter((r) => r.done).length,
    [deptReqs]
  );

  const deptSessions = useMemo(
    () => sessions.filter((s) => s.deptId === activeDept?.id),
    [sessions, activeDept]
  );

  const isItAdminLocked = activeDept?.id === 'it-admin' && roleMode !== 'manthan';

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !activeDept) return;
    onAddRequirement({
      deptId: activeDept.id,
      category: newCategory.trim() || 'General',
      title: newTitle.trim(),
      done: false,
    });
    setNewTitle('');
    setNewCategory('');
    setShowAddForm(false);
  };

  const handleDeleteWithUndo = (req) => {
    const idx = requirements.findIndex((r) => r.id === req.id);
    onDeleteRequirement(req.id);
    setDeletedUndo({ req, index: Math.max(0, idx) });
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setDeletedUndo(null), 5000);
  };

  if (!activeDept) return null;

  return (
    <div className="dept-workspace">
      <aside className="dept-sidebar">
        <div className="dept-sidebar-title" style={{ padding: '4px 8px 8px', fontSize: 11.5, fontWeight: 700, color: 'var(--text-soft)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Departments
        </div>
        {departments.map((d) => {
          const isActive = d.id === activeDept.id;
          return (
            <button
              key={d.id}
              className={`dept-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => {
                setSelectedDeptId(d.id);
                setShowAddForm(false);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: d.color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontWeight: 600, fontSize: 13 }}>{d.shortName || d.name}</span>
              </div>
            </button>
          );
        })}
      </aside>

      <section className="dept-detail-pane">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 20, color: activeDept.color }}>{activeDept.name}</h2>
              {roleMode === 'manthan' ? (
                <select
                  className="select"
                  aria-label="Department confidence"
                  style={{ width: 'auto', padding: '3px 8px', fontSize: 11.5, fontWeight: 700 }}
                  value={activeDept.confidence || 'Not Rated'}
                  onChange={(e) => onUpdateDepartment(activeDept.id, { confidence: e.target.value })}
                >
                  <option value="Not Rated">Confidence: Not Rated</option>
                  <option value="High">Confidence: High</option>
                  <option value="Medium">Confidence: Medium</option>
                  <option value="Low">Confidence: Low</option>
                </select>
              ) : (
                <ConfidenceBadge level={activeDept.confidence} labelPrefix="Confidence" />
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {activeDept.hod}
            </div>
            {activeDept.note && (
              <div style={{ fontSize: 12.5, color: 'var(--text-soft)', marginTop: 2 }}>
                {activeDept.note}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {isItAdminLocked ? (
              <span className="badge badge-unrated" style={{ padding: '6px 10px' }}>
                <Lock size={12} /> Slots reserved (assigned separately)
              </span>
            ) : (
              <button
                className="btn btn-accent btn-sm"
                onClick={() => onOpenBookingForDept(activeDept.id)}
              >
                <CalendarPlus size={14} /> Book Session
              </button>
            )}
          </div>
        </div>

        {/* Single Continuous Scope Checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h3 style={{ fontSize: 14.5 }}>Scope Checklist</h3>
              <span style={{ fontSize: 12, color: 'var(--text-soft)', fontWeight: 600 }}>
                {doneCount} / {deptReqs.length} completed
              </span>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowAddForm(!showAddForm)}
            >
              {showAddForm ? 'Close' : <><Plus size={13} /> Add Point</>}
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAdd} className="section-box" style={{ background: '#ffffff' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="req-title-input">Scope Item</label>
                  <input
                    id="req-title-input"
                    className="input"
                    required
                    placeholder="Scope item to check off..."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="req-tag-input">Tag (Optional)</label>
                  <input
                    id="req-tag-input"
                    className="input"
                    placeholder="e.g., Payroll"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Add Item
                </button>
              </div>
            </form>
          )}

          <div className="req-group-card">
            {deptReqs.length === 0 ? (
              <div style={{ padding: 14, fontSize: 13, color: 'var(--text-soft)' }}>
                No scope items added yet.
              </div>
            ) : (
              deptReqs.map((r) => (
                <div key={r.id} className="req-row" style={{ background: r.done ? '#f8fafc' : '#ffffff' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 1 }}>
                    <input
                      type="checkbox"
                      style={{ width: 15, height: 15, cursor: 'pointer' }}
                      checked={Boolean(r.done)}
                      onChange={(e) => onUpdateRequirement(r.id, { done: e.target.checked })}
                    />
                    <span
                      style={{
                        fontSize: 13.5,
                        fontWeight: 500,
                        color: r.done ? 'var(--text-soft)' : 'var(--text)',
                        textDecoration: r.done ? 'line-through' : 'none',
                      }}
                    >
                      {r.title}
                    </span>
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {r.category && r.category !== 'General' && r.category !== 'Workflows' && (
                      <span
                        className="badge"
                        style={{
                          background: 'var(--surface-muted)',
                          color: 'var(--text-soft)',
                          border: '1px solid var(--border)',
                          fontSize: 11,
                        }}
                      >
                        {r.category}
                      </span>
                    )}
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 4 }}
                      aria-label={`Remove ${r.title}`}
                      onClick={() => handleDeleteWithUndo(r)}
                      title="Remove"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sessions for this Department */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
          <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} /> Sessions ({deptSessions.length})
          </h3>
          {deptSessions.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-soft)', padding: '12px 14px', background: 'var(--surface-muted)', borderRadius: 10, border: '1px dashed var(--border-strong)' }}>
              {activeDept.id === 'it-admin'
                ? 'Slots intentionally kept empty — combined online dates (2h IT + 2h Admin) will be scheduled separately.'
                : 'No sessions booked yet.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {deptSessions.map((s) => (
                <button
                  key={s.id}
                  className="dept-session-row"
                  onClick={() => onSelectSession(s)}
                >
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{s.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                      {formatNiceDate(s.date)} · {s.time}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="badge" style={{ background: '#ffffff', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                      {s.sessionKind === 'Support Session' ? 'Support' : 'Main'}
                    </span>
                    <ModeBadge mode={s.mode} />
                    <StatusBadge status={s.bookingStatus} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {deletedUndo && (
        <div className="undo-toast" role="status">
          <span>Removed "{deletedUndo.req.title}"</span>
          <button
            className="btn btn-accent btn-sm"
            onClick={() => {
              onRestoreRequirement(deletedUndo.req, deletedUndo.index);
              setDeletedUndo(null);
            }}
          >
            <RotateCcw size={12} /> Undo
          </button>
        </div>
      )}
    </div>
  );
}
