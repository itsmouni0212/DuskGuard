import { useState } from 'react';
import { createJourney } from '../services/api.js';

export default function CreateJourney({ onJourneyCreated }) {
  const [formData, setFormData] = useState({
    travellerName: '',
    startLocation: '',
    destination: '',
    departureTime: '',
    expectedArrival: '',
    trustedContactName: '',
    trustedContactInfo: '',
    checkInIntervalMinutes: 15,
    latitude: 17.385,
    longitude: 78.4867,
    consent: false,
  });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable; using default coordinates.');
      return;
    }
    setGpsStatus('Fetching GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        }));
        setGpsStatus('Coordinates updated from device GPS.');
      },
      () => {
        setGpsStatus('GPS permission denied; using default coordinates.');
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (
      !formData.travellerName.trim() ||
      !formData.startLocation.trim() ||
      !formData.destination.trim() ||
      !formData.departureTime ||
      !formData.expectedArrival ||
      !formData.trustedContactName.trim() ||
      !formData.trustedContactInfo.trim()
    ) {
      setError('Please fill in all required journey and trusted-contact fields.');
      return;
    }

    if (new Date(formData.expectedArrival) <= new Date(formData.departureTime)) {
      setError('Expected arrival time must be after your estimated departure time.');
      return;
    }

    if (!formData.consent) {
      setError('Please agree to share your journey details with your trusted contact.');
      return;
    }

    setSubmitting(true);

    const apiPayload = {
      startLocation: formData.startLocation.trim(),
      destination: formData.destination.trim(),
      trustedContact: `${formData.trustedContactName.trim()} (${formData.trustedContactInfo.trim()})`,
      checkInIntervalMinutes: Number(formData.checkInIntervalMinutes),
      location: {
        latitude: Number(formData.latitude),
        longitude: Number(formData.longitude),
      },
    };

    try {
      const backendJourney = await createJourney(apiPayload);
      onJourneyCreated({
        ...backendJourney,
        travellerName: formData.travellerName.trim(),
        departureTime: formData.departureTime,
        expectedArrival: formData.expectedArrival,
        trustedContactName: formData.trustedContactName.trim(),
        trustedContactInfo: formData.trustedContactInfo.trim(),
      });
    } catch (err) {
      setError(err.message || 'Unable to connect to backend at http://localhost:3000.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-card">
      <h2>Plan Your Winter Journey</h2>
      <p className="form-subtitle">
        Set your route, check-in interval, and trusted contact before heading out.
      </p>

      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Traveller Name *</label>
          <input
            type="text"
            name="travellerName"
            placeholder="e.g., Charitha"
            value={formData.travellerName}
            onChange={handleChange}
          />
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Starting Location *</label>
            <input
              type="text"
              name="startLocation"
              placeholder="e.g., BVRIT Narsapur"
              value={formData.startLocation}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Destination *</label>
            <input
              type="text"
              name="destination"
              placeholder="e.g., Hyderabad"
              value={formData.destination}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Latitude (for Weather & Location)</label>
            <input
              type="number"
              step="any"
              name="latitude"
              value={formData.latitude}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Longitude (for Weather & Location)</label>
            <input
              type="number"
              step="any"
              name="longitude"
              value={formData.longitude}
              onChange={handleChange}
            />
          </div>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}
            onClick={handleUseCurrentLocation}
          >
            Use My Current GPS Coordinates
          </button>
          {gpsStatus && (
            <span style={{ marginLeft: '0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {gpsStatus}
            </span>
          )}
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Estimated Departure *</label>
            <input
              type="datetime-local"
              name="departureTime"
              value={formData.departureTime}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Expected Arrival *</label>
            <input
              type="datetime-local"
              name="expectedArrival"
              value={formData.expectedArrival}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Trusted Contact Name *</label>
            <input
              type="text"
              name="trustedContactName"
              placeholder="e.g., Alex Rivera"
              value={formData.trustedContactName}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Trusted Contact Phone or Email *</label>
            <input
              type="text"
              name="trustedContactInfo"
              placeholder="e.g., alex@email.com"
              value={formData.trustedContactInfo}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-group">
          <label>Check-in Interval *</label>
          <select
            name="checkInIntervalMinutes"
            value={formData.checkInIntervalMinutes}
            onChange={handleChange}
          >
            <option value={10}>Every 10 minutes</option>
            <option value={15}>Every 15 minutes</option>
            <option value={20}>Every 20 minutes</option>
            <option value={30}>Every 30 minutes</option>
          </select>
        </div>

        <label className="consent-box">
          <input
            type="checkbox"
            name="consent"
            checked={formData.consent}
            onChange={handleChange}
          />
          <span>
            I agree to share my journey details, check-in status, and last known location with my
            selected trusted contact.
          </span>
        </label>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={submitting}
        >
          {submitting ? 'Creating Journey...' : 'Create Journey'}
        </button>
      </form>
    </div>
  );
}