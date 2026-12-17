import React from 'react';
import { CheckCircle2, Clock, MapPin, Video, AlertCircle, Sparkles } from 'lucide-react';

export function ModeBadge({ mode }) {
  if (mode === 'In-Person') {
    return (
      <span className="badge badge-inperson">
        <MapPin size={11} /> In-Person
      </span>
    );
  }
  return (
    <span className="badge badge-online">
      <Video size={11} /> Online
    </span>
  );
}

export function StatusBadge({ status }) {
  switch (status) {
    case 'Confirmed':
      return (
        <span className="badge badge-confirmed">
          <CheckCircle2 size={11} /> Confirmed
        </span>
      );
    case 'HOD Requested':
      return (
        <span className="badge badge-requested">
          <Clock size={11} /> HOD Requested
        </span>
      );
    case 'Completed':
      return (
        <span className="badge badge-completed">
          <Sparkles size={11} /> Completed
        </span>
      );
    default:
      return <span className="badge badge-open">Open Slot</span>;
  }
}

export function ConfidenceBadge({ level, labelPrefix }) {
  const cls =
    level === 'High'
      ? 'badge-high'
      : level === 'Medium'
      ? 'badge-medium'
      : level === 'Low' || level === 'Needs Attention'
      ? 'badge-low'
      : 'badge-unrated';

  return (
    <span className={`badge ${cls}`}>
      {(level === 'Low' || level === 'Needs Attention') && <AlertCircle size={11} />}
      {labelPrefix ? `${labelPrefix}: ` : ''}
      {level || 'Not Rated'}
    </span>
  );
}
