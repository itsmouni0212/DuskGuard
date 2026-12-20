import { useState, useEffect } from 'react';
import {
  submitCheckIn,
  extendCheckIn,
  requestHelp,
  completeJourney,
  updateJourneyLocation,
  getJourneyStatus,
  escalateJourney,
} from '../services/api.js';

export default function TravellerDashboard({
  journey,
  assessment,
  onUpdateJourney,
  onNavigate,
}) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [feedback, setFeedback] = useState({ text: '', type: 'info' });
  const [busy, setBusy] = useState(false);

  // Sync countdown timer from backend's nextCheckInAt timestamp
  useEffect(() => {
    if (!journey?.nextCheckInAt) return;

    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(journey.nextCheckInAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [journey?.nextCheckInAt]);

  // Poll GET /journeys/{journeyId}/status every 15 seconds
  useEffect(() => {
    if (!journey?.journeyId || journey.status !== 'ACTIVE') return;

    const poll = setInterval(async () => {
      try {
        const statusData = await getJourneyStatus(journey.journeyId);
        let updatedStatus = statusData.journeyStatus || journey.status;

        // If backend reports ESCALATION_REQUIRED, call POST /escalate
        if (statusData.checkInStatus === 'ESCALATION_REQUIRED') {
          await escalateJourney(journey.journeyId);
          updatedStatus = 'ESCALATED';
          setFeedback({
            text: 'Check-in overdue past grace period — escalation recorded in DuskGuard.',
            type: 'danger',
          });
        }

        onUpdateJourney((prev) => ({
          ...prev,
          status: updatedStatus,
          checkInStatus: statusData.checkInStatus,
          nextCheckInAt: statusData.nextCheckInAt || prev.nextCheckInAt,
          lastLocationUpdateAt: statusData.lastLocationUpdateAt || prev.lastLocationUpdateAt,
        }));
      } catch {
        // Silent background poll retry
      }
    }, 15000);

    return () => clearInterval(poll);
  }, [journey?.journeyId, journey?.status, onUpdateJourney]);

  if (!journey) {
    return (
      <div className="form-card">
        <h2>No Active Journey</h2>
        <p className="form-subtitle">
          Plan a journey first to access the Traveller Dashboard.
        </p>
        <button className="btn btn-primary" onClick={() => onNavigate('create')}>
          Plan My Journey
        </button>
      </div>
    );
  }

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}`;
  };

  const formatTime = (iso) =>
    iso
      ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'Not available';

  const handleCheckIn = async () => {
    setBusy(true);
    try {
      const updated = await submitCheckIn(journey.journeyId);
      onUpdateJourney((prev) => ({ ...prev, ...updated, checkInStatus: 'ON_TRACK' }));
      setFeedback({ text: 'Your check-in has been recorded.', type: 'info' });
    } catch (err) {
      setFeedback({ text: err.message || "We couldn't record your check-in.", type: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const handleExtend = async () => {
    setBusy(true);
    try {
      const updated = await extendCheckIn(journey.journeyId, 10);
      onUpdateJourney((prev) => ({ ...prev, ...updated }));
      setFeedback({ text: 'Check-in deadline extended by 10 minutes.', type: 'info' });
    } catch (err) {
      setFeedback({ text: err.message || 'Could not extend check-in.', type: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestHelp = async () => {
    setBusy(true);
    try {
      const res = await requestHelp(journey.journeyId);
      onUpdateJourney((prev) => ({
        ...prev,
        ...(res.journey || {}),
        status: res.journey?.status || 'ESCALATED',
        escalationMessage: res.message,
        alertDelivery: res.alertDelivery,
      }));
      setFeedback({
        text: `${res.message} (${res.alertDelivery})`,
        type: 'danger',
      });
    } catch (err) {
      setFeedback({ text: err.message || 'Failed to submit help request.', type: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateLocation = async () => {
    setBusy(true);
    const lat = (journey.location?.latitude ?? 17.385) + 0.001;
    const lon = (journey.location?.longitude ?? 78.4867) + 0.001;
    try {
      const updated = await updateJourneyLocation(journey.journeyId, Number(lat.toFixed(5)), Number(lon.toFixed(5)));
      onUpdateJourney((prev) => ({
        ...prev,
        ...updated,
        location: { latitude: Number(lat.toFixed(5)), longitude: Number(lon.toFixed(5)) },
        lastLocationUpdateAt: updated.lastLocationUpdateAt || new Date().toISOString(),
      }));
      setFeedback({ text: 'Foreground location updated.', type: 'info' });
    } catch (err) {
      setFeedback({ text: err.message || 'Location update failed.', type: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const handleArrived = async () => {
    if (!window.confirm(`Confirm safe arrival at ${journey.destination}?`)) return;
    setBusy(true);
    try {
      const res = await completeJourney(journey.journeyId);
      onUpdateJourney((prev) => ({
        ...prev,
        ...(res.journey || {}),
        status: 'COMPLETED',
      }));
      setFeedback({ text: res.message || 'Journey completed!', type: 'info' });
    } catch (err) {
      setFeedback({ text: err.message || 'Could not complete journey.', type: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const statusUpper = (journey.status || 'ACTIVE').toUpperCase();
  const isClosed = ['COMPLETED', 'CANCELLED'].includes(statusUpper);

  const statusClass =
    statusUpper === 'ESCALATED'
      ? 'status-escalated'
      : journey.checkInStatus === 'CHECK_IN_OVERDUE'
      ? 'status-pending'
      : statusUpper === 'COMPLETED'
      ? 'status-completed'
      : 'status-active';

  const c = assessment?.cautionAssessment || {};
  const w = assessment?.weather || {};

  return (
    <div className="dashboard-grid">
      <div>
        <div className="dash-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
            }}
          >
            <div>
              <div className="metric-label">Traveller Dashboard • {journey.journeyId}</div>
              <h2>{journey.travellerName || 'Active Traveller'}</h2>
            </div>
            <span className={`status-pill ${statusClass}`}>{statusUpper}</span>
          </div>

          {feedback.text && (
            <div className={`toast-banner ${feedback.type === 'danger' ? 'danger' : ''}`}>
              {feedback.text}
            </div>
          )}

          <div className="timer-box">
            <div className="metric-label">
              Next Check-In Deadline ({journey.checkInStatus || 'ON_TRACK'})
            </div>
            <div
              className={`timer-digits ${
                statusUpper === 'ESCALATED' ? 'danger' : secondsLeft < 120 ? 'urgent' : ''
              }`}
            >
              {isClosed ? '--:--' : formatTimer(secondsLeft)}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Due at: <strong>{formatTime(journey.nextCheckInAt)}</strong> • Last check-in:{' '}
              <strong>{formatTime(journey.lastCheckInAt)}</strong>
            </div>
          </div>

          {!isClosed ? (
            <div className="action-stack">
              <button className="btn btn-primary" onClick={handleCheckIn} disabled={busy}>
                I'm OK / Check In Now
              </button>

              <div className="action-row">
                <button className="btn btn-warning" onClick={handleExtend} disabled={busy}>
                  Extend Check-in (+10m)
                </button>
                <button className="btn btn-danger" onClick={handleRequestHelp} disabled={busy}>
                  I Need Help
                </button>
              </div>

              <div className="action-row">
                <button className="btn btn-secondary" onClick={handleArrived} disabled={busy}>
                  I've Arrived
                </button>
                <button
                  className="btn btn-ghost"
                  style={{ border: '1px solid rgba(148,163,184,0.3)' }}
                  onClick={handleUpdateLocation}
                  disabled={busy}
                >
                  Update Location
                </button>
              </div>
            </div>
          ) : (
            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => onNavigate('create')}
            >
              Plan Another Journey
            </button>
          )}
        </div>
      </div>

      <div>
        <div className="dash-card">
          <h3 style={{ marginBottom: '0.75rem' }}>Journey Details</h3>
          <div className="info-row">
            <span className="info-label">From</span>
            <strong>{journey.startLocation}</strong>
          </div>
          <div className="info-row">
            <span className="info-label">To</span>
            <strong>{journey.destination}</strong>
          </div>
          <div className="info-row">
            <span className="info-label">Trusted Contact</span>
            <strong>{journey.trustedContact || 'Not specified'}</strong>
          </div>
        </div>

        <div className="dash-card">
          <h3 style={{ marginBottom: '0.75rem' }}>Location Status</h3>
          <div className="info-row">
            <span className="info-label">Coordinates</span>
            <strong>
              {journey.location
                ? `${journey.location.latitude}, ${journey.location.longitude}`
                : 'Not available'}
            </strong>
          </div>
          <div className="info-row">
            <span className="info-label">Last Updated</span>
            <strong>{formatTime(journey.lastLocationUpdateAt)}</strong>
          </div>
        </div>

        <div className="dash-card">
          <h3 style={{ marginBottom: '0.75rem' }}>Winter Caution Summary</h3>
          <div className="info-row">
            <span className="info-label">Caution Score</span>
            <strong style={{ color: 'var(--warning-amber)' }}>
              {c.score ?? 0}/{c.maximumScore ?? 12} ({c.level ?? 'LOW'})
            </strong>
          </div>
          <div className="info-row">
            <span className="info-label">Temperature</span>
            <strong>{w.temperatureC !== undefined ? `${w.temperatureC}°C` : 'Not available'}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}