import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand
} from '@aws-sdk/lib-dynamodb';

const localEndpoint = process.env.LOCALSTACK_ENDPOINT;

const dynamoClient = new DynamoDBClient({
  region: localEndpoint ? 'ap-south-1' : (process.env.AWS_REGION || 'ap-south-1'),
  ...(localEndpoint
    ? {
        endpoint: localEndpoint,
        credentials: {
          accessKeyId: 'test',
          secretAccessKey: 'test'
        }
      }
    : {})
});

const db = DynamoDBDocumentClient.from(dynamoClient);
const TABLE = process.env.JOURNEYS_TABLE || 'DuskGuardJourneys';

const response = (statusCode, data) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS'
  },
  body: JSON.stringify(data)
});

const getBody = (event) => {
  try {
    return event.body ? JSON.parse(event.body) : {};
  } catch {
    return null;
  }
};

async function getJourney(journeyId) {
  const result = await db.send(new GetCommand({
    TableName: TABLE,
    Key: { journeyId }
  }));
  return result.Item;
}

async function saveJourney(journey) {
  await db.send(new PutCommand({
    TableName: TABLE,
    Item: journey
  }));
}

export const handler = async (event) => {
  try {
    const method = event.httpMethod || event.requestContext?.http?.method || 'GET';
    const path = event.path || event.rawPath || '/';

    if (method === 'OPTIONS') {
      return response(200, { message: 'CORS preflight successful' });
    }

    if (method === 'GET' && path === '/health') {
      return response(200, {
        service: 'DuskGuard API',
        status: 'running',
        storage: 'DynamoDB'
      });
    }

    // Fetch real weather and calculate a transparent caution score
    if (method === 'GET' && path === '/weather') {
      const params = event.queryStringParameters || {};
      const latitude = Number(params.latitude);
      const longitude = Number(params.longitude);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
      ) {
        return response(400, {
          error: 'Valid latitude and longitude are required'
        });
      }

      const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
      weatherUrl.search = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,snowfall,weather_code,wind_speed_10m,wind_gusts_10m',
        daily: 'sunrise,sunset',
        forecast_days: '1',
        timezone: 'auto'
      }).toString();

      const weatherResponse = await fetch(weatherUrl);

      if (!weatherResponse.ok) {
        return response(502, {
          error: 'Weather provider unavailable'
        });
      }

      const weatherData = await weatherResponse.json();
      const current = weatherData.current;

      if (!current) {
        return response(502, {
          error: 'Weather data unavailable'
        });
      }

      let score = 0;
      const factors = [];

      const sunrise = weatherData.daily?.sunrise?.[0];
      const sunset = weatherData.daily?.sunset?.[0];
      let darkness = 'UNKNOWN';

      if (sunrise && sunset && current.time) {
        darkness = current.time < sunrise || current.time > sunset
          ? 'DARK'
          : 'DAYLIGHT';

        if (darkness === 'DARK') {
          score += 2;
          factors.push('Local time is outside daylight hours');
        }
      }

      if ([45, 48].includes(current.weather_code)) {
        score += 3;
        factors.push('Fog conditions reported');
      }

      if (Number(current.precipitation) > 0) {
        score += 2;
        factors.push('Precipitation reported');
      }

      if (Number(current.snowfall) > 0) {
        score += 2;
        factors.push('Snowfall reported');
      }

      if (Number(current.wind_speed_10m) >= 30) {
        score += 1;
        factors.push('Strong wind conditions');
      }

      if (Number(current.wind_gusts_10m) >= 50) {
        score += 1;
        factors.push('High wind gusts');
      }

      if (Number(current.temperature_2m) <= 5) {
        score += 1;
        factors.push('Very low temperature');
      }

      const cautionLevel = score >= 9 ? 'HIGH'
        : score >= 6 ? 'ELEVATED'
        : score >= 3 ? 'MODERATE'
        : 'LOW';

      return response(200, {
        source: 'Open-Meteo',
        coordinates: { latitude, longitude },
        observationTime: current.time,
        weather: {
          temperatureC: current.temperature_2m,
          feelsLikeC: current.apparent_temperature,
          humidityPercent: current.relative_humidity_2m,
          precipitationMm: current.precipitation,
          snowfallCm: current.snowfall,
          windSpeedKmh: current.wind_speed_10m,
          windGustsKmh: current.wind_gusts_10m,
          weatherCode: current.weather_code
        },
        cautionAssessment: {
          score,
          maximumScore: 12,
          level: cautionLevel,
          factors,
          explanation: 'A transparent environmental caution heuristic, not a prediction of accidents or personal safety.',
          visibility: 'Not measured by this endpoint',
          daylightStatus: darkness,
          sunrise: sunrise || null,
          sunset: sunset || null
        }
      });
    }
    // Create a journey
    if (method === 'POST' && path === '/journeys') {
      const body = getBody(event);

      if (!body) {
        return response(400, { error: 'Invalid JSON body' });
      }

      if (
        typeof body.startLocation !== 'string' ||
        !body.startLocation.trim() ||
        typeof body.destination !== 'string' ||
        !body.destination.trim()
      ) {
        return response(400, {
          error: 'startLocation and destination must be non-empty strings'
        });
      }

      if (
        body.trustedContact != null &&
        typeof body.trustedContact !== 'string'
      ) {
        return response(400, {
          error: 'trustedContact must be a string'
        });
      }

      if (
        body.location != null &&
        (typeof body.location !== 'object' || Array.isArray(body.location))
      ) {
        return response(400, {
          error: 'location must be an object'
        });
      }

      const now = new Date();
      const interval = Math.min(
        30,
        Math.max(5, Number(body.checkInIntervalMinutes) || 15)
      );

      const journey = {
        journeyId: randomUUID(),
        startLocation: body.startLocation,
        destination: body.destination,
        trustedContact: body.trustedContact || null,
        status: 'ACTIVE',
        createdAt: now.toISOString(),
        startedAt: now.toISOString(),
        lastCheckInAt: now.toISOString(),
        nextCheckInAt: new Date(
          now.getTime() + interval * 60000
        ).toISOString(),
        checkInIntervalMinutes: interval,
        gracePeriodMinutes: 5,
        location: body.location || null,
        lastLocationUpdateAt: body.location ? now.toISOString() : null
      };

      await saveJourney(journey);
      return response(201, journey);
    }

    // All remaining journey routes require an ID
    const match = path.match(/^\/journeys\/([^/]+)(?:\/([^/]+))?$/);

    if (!match) {
      return response(404, { error: 'Route not found' });
    }

    const journeyId = decodeURIComponent(match[1]);
    const action = match[2] || null;

    const journey = await getJourney(journeyId);

    if (!journey) {
      return response(404, { error: 'Journey not found' });
    }

    // Retrieve a journey
    if (method === 'GET' && !action) {
      return response(200, journey);
    }

    // Prevent changes to completed or cancelled journeys
    if (['COMPLETED', 'CANCELLED'].includes(journey.status)) {
      return response(409, {
        error: 'This journey is already closed',
        journeyStatus: journey.status
      });
    }

    // Update the traveller's latest location
    if (method === 'PATCH' && action === 'location') {
      if (journey.status !== 'ACTIVE') {
        return response(409, {
          error: "Journey is not active (current status: " + journey.status + ")"
        });
      }

      const body = getBody(event);

      const latitude = Number(body?.latitude);
      const longitude = Number(body?.longitude);

      if (
        body?.latitude == null ||
        body?.longitude == null ||
        String(body.latitude).trim() === '' ||
        String(body.longitude).trim() === '' ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
      ) {
        return response(400, {
          error: 'Valid latitude and longitude are required'
        });
      }

      journey.location = {
        latitude,
        longitude
      };
      journey.lastLocationUpdateAt = new Date().toISOString();

      await saveJourney(journey);
      return response(200, journey);
    }

    // Confirm a scheduled check-in
    if (method === 'POST' && action === 'checkin') {
      if (journey.status !== 'ACTIVE') {
        return response(409, {
          error: "Journey is not active (current status: " + journey.status + ")"
        });
      }

      const now = new Date();

      journey.lastCheckInAt = now.toISOString();
      journey.nextCheckInAt = new Date(
        now.getTime() + journey.checkInIntervalMinutes * 60000
      ).toISOString();
      journey.status = 'ACTIVE';
      journey.escalationStatus = null;

      await saveJourney(journey);
      return response(200, journey);
    }

    // Extend the next check-in deadline
    if (method === 'POST' && action === 'extend-checkin') {
      if (journey.status !== 'ACTIVE') {
        return response(409, {
          error: "Journey is not active (current status: " + journey.status + ")"
        });
      }

      const body = getBody(event);
      const extraMinutes = Math.min(
        30,
        Math.max(5, Number(body?.additionalMinutes ?? body?.minutes) || 10)
      );

      journey.nextCheckInAt = new Date(
        Math.max(Date.now(), new Date(journey.nextCheckInAt).getTime()) +
        extraMinutes * 60000
      ).toISOString();
      journey.status = 'ACTIVE';

      await saveJourney(journey);
      return response(200, journey);
    }

    // Check whether a check-in is overdue
    if (method === 'GET' && action === 'status') {
      const now = Date.now();
      const deadline = new Date(journey.nextCheckInAt).getTime();
      const graceEnds = deadline + journey.gracePeriodMinutes * 60000;

      let checkInStatus = journey.status === 'ACTIVE'
        ? 'ON_TRACK'
        : 'NOT_ACTIVE';

      if (journey.status === 'ACTIVE' && now > deadline) {
        checkInStatus = now > graceEnds
          ? 'ESCALATION_REQUIRED'
          : 'CHECK_IN_OVERDUE';
      }

      return response(200, {
        journeyId,
        journeyStatus: journey.status,
        checkInStatus,
        nextCheckInAt: journey.nextCheckInAt,
        gracePeriodMinutes: journey.gracePeriodMinutes,
        lastLocationUpdateAt: journey.lastLocationUpdateAt
      });
    }

    // Record a help request. This MVP does not send SMS or call emergency services.
    if (method === 'POST' && action === 'request-help') {
      if (journey.status !== 'ACTIVE') {
        return response(409, {
          error: "Journey is not active (current status: " + journey.status + ")"
        });
      }

      journey.status = 'HELP_REQUESTED';
      journey.helpRequestedAt = new Date().toISOString();
      journey.escalationStatus = 'IN_APP_ONLY';

      await saveJourney(journey);
      return response(200, {
        message: 'Help request recorded in DuskGuard',
        alertDelivery: 'Not configured in this MVP',
        journey
      });
    }

    // Record an escalation after the grace period
    if (method === 'POST' && action === 'escalate') {
      if (journey.status !== 'ACTIVE') {
        return response(409, {
          error: "Journey is not active (current status: " + journey.status + ")"
        });
      }

      const deadline = new Date(journey.nextCheckInAt).getTime();
      const graceEnds = deadline + journey.gracePeriodMinutes * 60000;

      if (Date.now() <= graceEnds) {
        return response(409, {
          error: 'Grace period has not ended yet'
        });
      }

      journey.status = 'ESCALATED';
      journey.escalatedAt = new Date().toISOString();
      journey.escalationStatus = 'IN_APP_ONLY';

      await saveJourney(journey);
      return response(200, {
        message: 'Escalation recorded in DuskGuard',
        alertDelivery: 'Not configured in this MVP',
        journey
      });
    }

    // Confirm safe arrival
    if (method === 'POST' && action === 'complete') {
      if (!['ACTIVE', 'HELP_REQUESTED', 'ESCALATED'].includes(journey.status)) {
        return response(409, {
          error: "Journey cannot be completed from its current status: " + journey.status
        });
      }

      journey.status = 'COMPLETED';
      journey.completedAt = new Date().toISOString();

      await saveJourney(journey);
      return response(200, {
        message: 'Journey completed',
        journey
      });
    }

    // Cancel a journey
    if (method === 'POST' && action === 'cancel') {
      if (!['ACTIVE', 'HELP_REQUESTED', 'ESCALATED'].includes(journey.status)) {
        return response(409, {
          error: "Journey cannot be cancelled from its current status: " + journey.status
        });
      }

      journey.status = 'CANCELLED';
      journey.cancelledAt = new Date().toISOString();

      await saveJourney(journey);
      return response(200, {
        message: 'Journey cancelled',
        journey
      });
    }

    return response(404, { error: 'Action not found' });

  } catch (error) {
    console.error('DuskGuard API error:', error);
    return response(500, {
      error: 'Internal server error',
      message: error.message
    });
  }
};
















