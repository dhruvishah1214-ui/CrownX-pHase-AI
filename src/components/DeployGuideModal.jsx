import React, { useRef } from 'react';
import { X, Download, Upload, RotateCcw, Database } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabaseClient';

export function DeployGuideModal({
  isOpen,
  onClose,
  portalData,
  onImportJson,
  onResetDemo,
}) {
  const fileRef = useRef(null);

  if (!isOpen) return null;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(portalData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crown-vet-phaze-portal-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        onImportJson(parsed);
        onClose();
      } catch {
        alert('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="overlay-center" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div>
            <h3 style={{ fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={18} /> Live Sharing, Sync &amp; Backup
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-soft)' }}>
              Current Mode: <strong>{isSupabaseConfigured ? 'Live Supabase Multi-User Sync' : 'Local Browser Sync (Demo / Single-Device)'}</strong>
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="panel-body">
          <div className="section-box">
            <strong style={{ fontSize: 13.5 }}>How to Share One Live Link with All HODs &amp; Manthan (Zero Notion Needed)</strong>
            <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              <li>
                Create a free project on <strong>Supabase</strong> and run the included <code>supabase_schema.sql</code> file in the SQL Editor.
              </li>
              <li>
                Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> as environment variables in <strong>Vercel</strong> or <strong>Netlify</strong> and deploy this folder.
              </li>
              <li>
                Share the single deployed URL with your team, HODs, and Manthan — zero accounts or installs needed for anyone to view, book slots, write scope, or update confidence.
              </li>
            </ol>
          </div>

          <div className="section-box" style={{ background: '#ffffff' }}>
            <strong style={{ fontSize: 13.5 }}>Backup &amp; Demo Controls</strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-secondary btn-sm" onClick={handleExport}>
                <Download size={13} /> Export JSON Snapshot
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                <Upload size={13} /> Import JSON Snapshot
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleFile}
              />
              <button
                className="btn btn-secondary btn-sm"
                style={{ color: 'var(--red)', borderColor: '#fecaca' }}
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
              >
                <RotateCcw size={13} /> Reset to Initial Plan
              </button>
            </div>
          </div>
        </div>

        <div className="panel-footer">
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
