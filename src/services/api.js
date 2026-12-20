const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'https://contents-phase-queries-banners.trycloudflare.com';

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      message = errData.message || errData.error || message;
    } catch {
      const errText = await response.text().catch(() => '');
      if (errText) message = errText;
    }

    if (response.status === 400) message = `Invalid input: ${message}`;
    if (response.status === 404) message = `Journey not found: ${message}`;
    if (response.status === 409) message = `Invalid state for this action: ${message}`;
    throw new Error(message);
  }

  return response.json();
}

// A. Create Journey (sets status: "ACTIVE" automatically)
export const createJourney = (payload) =>
  apiRequest('/journeys', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// Get full journey details
export const getJourney = (journeyId) =>
  apiRequest(`/journeys/${journeyId}`);

// B. Weather Assessment (requires latitude & longitude)
export const getWeatherAssessment = (latitude, longitude) =>
  apiRequest(`/weather?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`);

// C. Check-in ("I'm OK")
export const submitCheckIn = (journeyId) =>
  apiRequest(`/journeys/${journeyId}/checkin`, {
    method: 'POST',
  });

// D. Extend Check-in
export const extendCheckIn = (journeyId, additionalMinutes = 10) =>
  apiRequest(`/journeys/${journeyId}/extend-checkin`, {
    method: 'POST',
    body: JSON.stringify({ additionalMinutes }),
  });

// E. Request Help ("I Need Help")
export const requestHelp = (journeyId) =>
  apiRequest(`/journeys/${journeyId}/request-help`, {
    method: 'POST',
  });

// F. Poll Journey Status
export const getJourneyStatus = (journeyId) =>
  apiRequest(`/journeys/${journeyId}/status`);

// G. Complete Journey ("I've Arrived")
export const completeJourney = (journeyId) =>
  apiRequest(`/journeys/${journeyId}/complete`, {
    method: 'POST',
  });

// 3a. Update Live Foreground Location
export const updateJourneyLocation = (journeyId, latitude, longitude) =>
  apiRequest(`/journeys/${journeyId}/location`, {
    method: 'PATCH',
    body: JSON.stringify({ latitude, longitude }),
  });

// 3b. Trigger Escalation when status returns ESCALATION_REQUIRED
export const escalateJourney = (journeyId) =>
  apiRequest(`/journeys/${journeyId}/escalate`, {
    method: 'POST',
  });