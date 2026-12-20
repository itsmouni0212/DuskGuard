import { useState, useEffect } from 'react';
import { getWeatherAssessment } from '../services/api.js';

export default function Assessment({ journey, onProceedToDashboard, onBack }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [weatherData, setWeatherData] = useState(null);

  const fetchAssessment = async () => {
    if (!journey) return;
    setLoading(true);
    setError('');
    try {
      const lat = journey.location?.latitude ?? 17.385;
      const lon = journey.location?.longitude ?? 78.4867;
      const data = await getWeatherAssessment(lat, lon);
      setWeatherData(data);
    } catch (err) {
      setError(err.message || 'Unable to load weather assessment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessment();
  }, [journey]);

  if (!journey) {
    return (
      <div className="form-card">
        <h2>No Journey Selected</h2>
        <p className="form-subtitle">Create a journey first to view its winter assessment.</p>
        <button className="btn btn-primary" onClick={onBack}>
          Plan a Journey
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="form-card">
        <p>Loading live environmental assessment for {journey.startLocation}...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="form-card">
        <h2>Weather Assessment Unavailable</h2>
        <div className="error-banner">{error}</div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-primary" onClick={fetchAssessment}>
            Retry
          </button>
          <button className="btn btn-secondary" onClick={() => onProceedToDashboard(null)}>
            Continue to Traveller Dashboard
          </button>
        </div>
      </div>
    );
  }

  const w = weatherData?.weather || {};
  const c = weatherData?.cautionAssessment || {};
  const level = (c.level || 'LOW').toUpperCase();

  const bannerClass =
    level === 'HIGH' ? 'high' : level === 'ELEVATED' || level === 'MODERATE' ? 'elevated' : 'low';

  return (
    <div className="form-card">
      <div className="assessment-header">
        <div>
          <h2>Environmental Route Assessment</h2>
          <p className="form-subtitle" style={{ marginBottom: 0 }}>
            {journey.startLocation} → {journey.destination}
          </p>
        </div>
        <span className="hero-badge" style={{ marginBottom: 0 }}>
          Status: {journey.status} • ID: {journey.journeyId}
        </span>
      </div>

      {/* Caution Score Banner */}
      <div className={`caution-banner ${bannerClass}`}>
        <div>
          <div className="metric-label">Winter Caution Level</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{level}</div>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Daylight: {c.daylightStatus || 'Not available'} •{' '}
            {c.visibility || 'Visibility not available'}
          </div>
        </div>
        <div className="caution-score">
          {c.score ?? 0}/{c.maximumScore ?? 12}
        </div>
      </div>

      {/* Weather Metrics */}
      <div className="metrics-grid">
        <div className="metric-box">
          <div className="metric-label">Temperature</div>
          <div className="metric-value">
            {w.temperatureC !== undefined ? `${w.temperatureC}°C` : 'Not available'}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Feels Like</div>
          <div className="metric-value">
            {w.feelsLikeC !== undefined ? `${w.feelsLikeC}°C` : 'Not available'}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Wind / Gusts</div>
          <div className="metric-value">
            {w.windSpeedKmh !== undefined ? `${w.windSpeedKmh} km/h` : 'Not available'}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Precipitation</div>
          <div className="metric-value">
            {w.precipitationMm !== undefined ? `${w.precipitationMm} mm` : 'Not available'}
          </div>
        </div>
      </div>

      {/* Factors & Transparency Note */}
      <div className="tips-list">
        <h4>Assessment Details & Factors</h4>
        {c.factors && c.factors.length > 0 ? (
          <ul>
            {c.factors.map((f, idx) => (
              <li key={idx}>{typeof f === 'string' ? f : JSON.stringify(f)}</li>
            ))}
          </ul>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            No severe weather risk factors flagged at this location right now.
          </p>
        )}
        {c.explanation && (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.6rem' }}>
            {c.explanation}
          </p>
        )}
      </div>

      {/* Source & Timestamp */}
      <div className="meta-footer">
        <span>Source: {weatherData?.source || 'Not available'}</span>
        <span>
          Observed:{' '}
          {weatherData?.observationTime
            ? new Date(weatherData.observationTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Not available'}
        </span>
      </div>

      <button
        className="btn btn-primary"
        style={{ width: '100%' }}
        onClick={() => onProceedToDashboard(weatherData)}
      >
        Open Active Traveller Dashboard
      </button>
    </div>
  );
}