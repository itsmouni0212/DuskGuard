# DuskGuard
### Get home through the fog. Someone is looking out for you.

**A winter commute companion built to make travelling alone feel a little less uncertain.**

DuskGuard is a personal safety companion designed for people travelling alone in difficult winter conditions — when fog reduces visibility, darkness makes familiar routes feel unfamiliar, and the people waiting at home have no easy way of knowing whether the journey is going as planned.

It brings environmental awareness, journey check-ins, location updates, and an in-app emergency workflow into one experience. Travellers can share their journey with a trusted contact, stay accountable through scheduled check-ins, and raise a help request when they need assistance.

The idea is straightforward: **a journey should not become a guessing game for the person travelling or the person waiting.**

---

## The problem we're addressing

A routine commute can become more challenging when weather and visibility deteriorate. Yet most safety tools are reactive: someone has to notice a problem, make a call, or manually ask for help.

There is also a gap between sharing a location and actually managing a journey. A location pin alone does not tell a trusted contact whether someone has checked in, whether their journey is overdue, or whether they have explicitly requested help.

DuskGuard approaches this as a journey-management problem rather than simply another location-sharing application.

## What DuskGuard does

### 1. Environmental awareness

DuskGuard retrieves current weather information and evaluates conditions that may make a journey more difficult.

Its winter caution score considers:

- Fog conditions
- Precipitation and snowfall
- Wind speed and gusts
- Low temperatures
- Daylight and darkness

The score is designed to make environmental conditions easier to understand, rather than present an unexplained warning.

### 2. Journey creation and sharing

Travellers can create a journey by specifying their starting point and destination, with an option to provide trusted-contact information.

Journey information is maintained by the backend so that the application can track its current state.

### 3. Location updates

The application supports submitting the traveller's latest coordinates during an active journey.

This allows the application to retain the most recently reported location rather than relying on a static starting point.

### 4. Scheduled check-ins

DuskGuard introduces a simple accountability mechanism:

- The traveller checks in during the journey.
- The check-in deadline can be extended when needed.
- The backend evaluates whether a check-in is overdue.
- If the deadline passes, the application can identify when escalation is required.

A missed check-in is treated as a reason to seek confirmation, not automatic proof that someone is in danger.

### 5. In-app help and escalation

A traveller can explicitly request help without waiting for the normal check-in process.

The backend records the request and updates the journey's escalation state. This provides a clear application-level event that can be surfaced to the trusted-contact interface.

**Our design principle:** emergency state transitions are controlled by deterministic backend logic. An AI model is not responsible for deciding whether an emergency exists.

---

## How it works

```text
             TRAVELLER
                 |
                 v
          DUSKGUARD FRONTEND
                 |
                 v
            API GATEWAY
                 |
                 v
           AWS LAMBDA
                 |
        +--------+---------+
        |        |         |
        v        v         v
     WEATHER  JOURNEY   CHECK-IN &
      DATA    LOGIC     ESCALATION
        |        |         |
        |        +----+----+
        |             |
        v             v
    OPEN-METEO     DYNAMODB
                      |
                      v
              JOURNEY STATE
              & EVENT DATA
```

The frontend communicates with a serverless API. The backend handles journey operations, check-in validation, location updates, and escalation state transitions. Journey information is persisted in DynamoDB-compatible storage.

The weather assessment is retrieved separately through Open-Meteo.

---

## Technology stack

| Layer | Technology |
|---|---|
| Backend runtime | Node.js 22 |
| Serverless compute | AWS Lambda |
| API routing | Amazon API Gateway / AWS SAM |
| Database | Amazon DynamoDB |
| Local AWS emulation | LocalStack |
| Container environment | Docker |
| Serverless development | AWS SAM CLI |
| Weather data | Open-Meteo |
| Frontend | Web application |

The backend is structured around a single API handler, with journey state and persistence managed through DynamoDB operations.

## Backend API

The current backend exposes the following endpoints:

| Method | Endpoint | Responsibility |
|---|---|---|
| `GET` | `/health` | API health check |
| `GET` | `/weather` | Retrieve weather assessment |
| `POST` | `/journeys` | Create a journey |
| `GET` | `/journeys/{journey_id}` | Retrieve journey details |
| `PATCH` | `/journeys/{journey_id}/location` | Update latest location |
| `POST` | `/journeys/{journey_id}/checkin` | Submit a check-in |
| `POST` | `/journeys/{journey_id}/extend-checkin` | Extend check-in deadline |
| `GET` | `/journeys/{journey_id}/status` | Evaluate journey status |
| `POST` | `/journeys/{journey_id}/request-help` | Record an immediate help request |
| `POST` | `/journeys/{journey_id}/escalate` | Record escalation |
| `POST` | `/journeys/{journey_id}/complete` | Complete a journey |
| `POST` | `/journeys/{journey_id}/cancel` | Cancel a journey |

Weather requests use latitude and longitude:

`GET /weather?latitude=17.3850&longitude=78.4867`

---

## Engineering decisions

