import { useState, useEffect } from 'react';
import { getJourneyStatus, getJourney } from '../services/api.js';

export default function ContactDashboard({ journey, assessment, onUpdateJourney, onNavigate }) {
  const [authorized, setAuthorized] = useState(true);
  const [liveStatus, setLiveStatus] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshFromBackend = async () => {
    if (!journey?.journeyId) return;
    setRefreshing(true);
    try {
      const [statusData, fullJourney] = await Promise.all([
        getJourneyStatus(journey.journeyId),
        getJourney(journey.journeyId),
      ]);
      setLiveStatus(statusData);
      onUpdateJourney((prev) => ({ ...prev, ...fullJourney }));
    } catch {
      // Keep last known state if offline
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    refreshFromBackend();
  }, [journey?.journeyId]);

  if (!journey) {
    return (
      <div className="form-card">
        <h2>No Shared Journey Found</h2>
        <p className="form-subtitle">
          Create a journey first to inspect its shared Trusted Contact status.
        </p>
        <button className="btn btn-primary" onClick={() => onNavigate('create')}>
          Plan a Demo Journey
        </button>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="form-card">
        <h2>Access Restricted</h2>
        <p className="form-subtitle">
          You are not authorised to view this private journey. Only the designated trusted contact (
          {journey.trustedContact}) can view these details.
        </p>
        <button className="btn btn-secondary" onClick={() => setAuthorized(true)}>
          Sign in as Trusted Contact (Demo)
        </button>
      </div>
    );
  }

  const formatTime = (iso) =>
    iso
      ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'Not available';

  const statusUpper = (liveStatus?.journeyStatus || journey.status || 'ACTIVE').toUpperCase();
  const checkInState = liveStatus?.checkInStatus || journey.checkInStatus || 'ON_TRACK';
  const isEscalated =
    statusUpper === 'ESCALATED' || checkInState === 'ESCALATION_REQUIRED';
  const isOverdue = checkInState === 'CHECK_IN_OVERDUE';

  const statusClass = isEscalated
    ? 'status-escalated'
    : isOverdue
    ? 'status-pending'
    : statusUpper === 'COMPLETED'
    ? 'status-completed'
    : 'status-active';

  const c = assessment?.cautionAssessment || {};

  return (
    <div className="dashboard-grid">
      <div>
        <div className="dash-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '1rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <div className="metric-label">Trusted Contact View • {journey.journeyId}</div>
              <h2>Watching over {journey.travellerName || 'Traveller'}</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Designated Contact: <strong>{journey.trustedContact || 'Assigned Contact'}</strong>
              </p>
            </div>
            <span className={`status-pill ${statusClass}`}>
              {statusUpper} ({checkInState})
            </span>
          </div>

          <div
            className={`toast-banner ${isEscalated || isOverdue ? 'danger' : ''}`}
            style={{ marginBottom: '1.25rem' }}
          >
            {isEscalated
              ? 'ALERT: Escalation recorded in DuskGuard. External SMS/call delivery is not configured in this MVP.'
              : isOverdue
              ? 'WARNING: Traveller check-in is overdue and currently inside the grace period.'
              : statusUpper === 'COMPLETED'
              ? 'Traveller has confirmed safe arrival at their destination.'
              : 'Journey is active and check-ins are on schedule.'}
          </div>

          {isEscalated && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1.5px solid var(--danger-red)',
                borderRadius: '12px',
                padding: '1.2rem',
                marginBottom: '1.25rem',
              }}
            >
              <h3 style={{ color: '#fca5a5', marginBottom: '0.5rem' }}>
                Escalation Record Active
              </h3>
              <div className="info-row">
                <span className="info-label">Reason</span>
                <strong>{journey.escalationMessage || 'Help requested or check-in missed'}</strong>
              </div>
              <div className="info-row">
                <span className="info-label">Alert Delivery</span>
                <strong>{journey.alertDelivery || 'Shown in-app only (MVP)'}</strong>
              </div>
              <div className="info-row">
                <span className="info-label">Last Known Coordinates</span>
                <strong>
                  {journey.location
                    ? `${journey.location.latitude}, ${journey.location.longitude}`
                    : 'Not available'}
                </strong>
              </div>
            </div>
          )}

          <h3 style={{ marginBottom: '0.6rem' }}>Shared Journey Summary</h3>
          <div className="info-row">
            <span className="info-label">Starting Location</span>
            <strong>{journey.startLocation}</strong>
          </div>
          <div className="info-row">
            <span className="info-label">Destination</span>
            <strong>{journey.destination}</strong>
          </div>
          <div className="info-row">
            <span className="info-label">Next Check-In Due</span>
            <strong>{formatTime(liveStatus?.nextCheckInAt || journey.nextCheckInAt)}</strong>
          </div>
          <div className="info-row">
            <span className="info-label">Last Confirmed Check-In</span>
            <strong>{formatTime(journey.lastCheckInAt)}</strong>
          </div>

          <div
            style={{
              marginTop: '1.25rem',
              display: 'flex',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <button
              className="btn btn-primary"
              onClick={refreshFromBackend}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing...' : 'Refresh Status from Backend'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => onNavigate('traveller')}
            >
              Switch to Traveller View
            </button>
            <button
              className="btn btn-ghost"
              style={{ fontSize: '0.82rem' }}
              onClick={() => setAuthorized(false)}
            >
              Test Unauthorised View
            </button>
          </div>
        </div>
      </div>

      <div>
        <div className="dash-card">
          <h3 style={{ marginBottom: '0.75rem' }}>Last Available Location</h3>
          <div className="info-row">
            <span className="info-label">Coordinates</span>
            <strong>
              {journey.location
                ? `${journey.location.latitude}, ${journey.location.longitude}`
                : 'Not available'}
            </strong>
          </div>
          <div className="info-row">
            <span className="info-label">Last Location Update</span>
            <strong>
              {formatTime(liveStatus?.lastLocationUpdateAt || journey.lastLocationUpdateAt)}
            </strong>
          </div>
          <div className="info-row">
            <span className="info-label">Tracking Mode</span>
            <strong>Foreground updates only (not continuous GPS)</strong>
          </div>
        </div>

        <div className="dash-card">
          <h3 style={{ marginBottom: '0.75rem' }}>Environmental Context</h3>
          <div className="info-row">
            <span className="info-label">Caution Score</span>
            <strong style={{ color: 'var(--warning-amber)' }}>
              {c.score ?? 0}/{c.maximumScore ?? 12} ({c.level ?? 'LOW'})
            </strong>
          </div>
          <div className="info-row">
            <span className="info-label">Visibility</span>
            <strong>{c.visibility || 'Not measured by this endpoint'}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}