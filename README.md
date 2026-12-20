# DuskGuard
### Get home through the fog. Someone is looking out for you.

**A winter commute companion designed to help people travelling alone stay informed, connected, and accountable throughout their journey.**

[![AWS](https://img.shields.io/badge/Cloud-AWS%20Serverless-orange)](https://aws.amazon.com/)
[![Runtime](https://img.shields.io/badge/Runtime-Node.js%2022-green)](https://nodejs.org/)
[![Backend](https://img.shields.io/badge/Backend-AWS%20Lambda-orange)](https://aws.amazon.com/lambda/)
[![Database](https://img.shields.io/badge/Database-DynamoDB-blue)](https://aws.amazon.com/dynamodb/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## The idea

A journey does not become risky only because something goes wrong. Sometimes, the problem is that nobody knows when something has gone wrong.

Fog, darkness, cold temperatures, and poor weather can make an ordinary commute more difficult. For someone travelling alone, uncertainty can become an additional concern.

**DuskGuard approaches this problem through environmental awareness, journey tracking, scheduled check-ins, and a structured help-escalation workflow.**

Rather than attempting to predict crime or make decisions about a person's safety, DuskGuard focuses on something more practical: helping travellers stay informed and giving them a clear way to request help and keep a trusted contact in the loop.

## What DuskGuard does

### 1. Environmental awareness

DuskGuard retrieves current weather conditions using the Open-Meteo API and evaluates relevant environmental factors, including:

- Temperature and precipitation
- Snowfall and wind conditions
- Fog-related weather codes
- Daylight and darkness, using sunrise and sunset data

A transparent, rule-based caution score summarizes the conditions into four levels:

| Score | Assessment |
|---|---|
| 0–2 | LOW |
| 3–5 | MODERATE |
| 6–8 | ELEVATED |
| 9–12 | HIGH |

The score is an environmental caution heuristic, not a validated safety probability or a prediction of criminal activity.

### 2. Journey creation and tracking

Travellers can create a journey with a starting point, destination, and trusted-contact details.

During an active journey, the system supports:

- Journey creation and retrieval
- Location updates
- Last-known-location persistence
- Journey status tracking
- Explicit arrival confirmation
- Journey cancellation

Location updates are supported while the application is actively running and permitted to access the device's location.

### 3. Scheduled check-ins

DuskGuard introduces a check-in workflow to help travellers remain accountable during their commute.

- Travellers can confirm that they are okay.
- Check-in deadlines are tracked by the backend.
- Travellers can request additional time.
- Overdue check-ins can enter a grace-period workflow.
- The backend can identify when escalation is required.

The system does not assume that a stationary traveller is in danger. It relies on explicit check-in states and user responses.

### 4. Help and escalation

When a traveller needs assistance, they can use the **I Need Help** action.

The backend records the request and updates the journey's escalation state. The application can surface the alert and available last-known-location information in its in-app trusted-contact workflow.

The MVP implements in-app escalation. External SMS, telephone calls, and push-notification delivery are not yet integrated.

---

## How it works

```text
       TRAVELLER
           |
           v
   Create a journey
           |
           v
  Assess environmental
       conditions
           |
           v
  Track journey and
   update location
           |
           v
    Scheduled check-in
           |
      +----+----+
      |         |
      v         v
   Confirmed   Overdue
      |         |
      v         v
   Continue   Grace period
   journey        |
                  v
            No response?
                  |
                  v
          Escalation required
                  |
                  v
          In-app help alert
                  |
                  v
       Trusted-contact workflow
```

A traveller can also request help immediately, without waiting for a check-in deadline.

## Architecture

DuskGuard uses a serverless-oriented backend architecture built around AWS services and compatible local development tooling.

```text
              FRONTEND
                  |
                  v
             API Gateway
                  |
                  v
             AWS Lambda
                  |
          +-------+--------+
          |                |
          v                v
    Open-Meteo API    DynamoDB
     Weather data    Journey data
```

### Technology stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js 22 |
| API architecture | AWS Serverless Application Model |
| Compute | AWS Lambda |
| API layer | API Gateway |
| Database | Amazon DynamoDB |
| Infrastructure | AWS SAM |
| Local AWS emulation | LocalStack |
| Weather data | Open-Meteo API |
| Version control | Git and GitHub |

**Development environment:** The current backend demonstration runs using AWS SAM Local and LocalStack. This provides a local AWS-compatible development environment; it should not be confused with a production deployment on AWS.

## Backend API

The backend exposes REST endpoints for the core journey lifecycle.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check API availability |
| GET | `/weather` | Retrieve environmental conditions |
| POST | `/journeys` | Create a journey |
| GET | `/journeys/{id}` | Retrieve journey details |
| PATCH | `/journeys/{id}/location` | Update traveller location |
| POST | `/journeys/{id}/checkin` | Confirm a check-in |
| POST | `/journeys/{id}/extend-checkin` | Extend a check-in deadline |
| GET | `/journeys/{id}/status` | Retrieve journey and check-in status |
| POST | `/journeys/{id}/request-help` | Record an immediate help request |
| POST | `/journeys/{id}/escalate` | Record an escalation |
| POST | `/journeys/{id}/complete` | Confirm arrival |
| POST | `/journeys/{id}/cancel` | Cancel a journey |

All journey state and check-in decisions are handled by backend logic rather than delegated to an AI model.

## Running the backend locally

### Prerequisites

Install the following:

- Node.js 22 or later
- Docker Desktop
- AWS SAM CLI
- AWS CLI
- LocalStack

### 1. Clone the repository

```bash
git clone https://github.com/itsmouni0212/DuskGuard.git
cd DuskGuard
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure local AWS credentials

For local development with LocalStack, use dummy credentials:

**PowerShell**
```powershell
$env:AWS_ACCESS_KEY_ID = "test"
$env:AWS_SECRET_ACCESS_KEY = "test"
$env:AWS_DEFAULT_REGION = "ap-south-1"
```

These credentials are for local emulation only. Do not use them as real AWS credentials.

### 4. Start LocalStack

Ensure Docker Desktop is running, then start LocalStack:

```bash
docker run -d --name localstack -p 4566:4566 -e SERVICES=dynamodb localstack/localstack
```

If the container already exists, start it instead:

```bash
docker start localstack
```

### 5. Build the SAM application

```bash
sam validate --lint
sam build
```

### 6. Start the local API

```bash
sam local start-api --region ap-south-1 --host 0.0.0.0 --port 3000
```

The API should now be accessible at:

```text
http://localhost:3000
```

Check its availability:

```text
GET http://localhost:3000/health
```

**Note:** The local Lambda environment must be able to reach the LocalStack endpoint configured in `template.yaml`. The current development configuration uses `host.docker.internal:4566`.

## Project structure

```text
DuskGuard/
│
├── src/
│   └── handlers/
│       └── app.mjs
│
├── template.yaml
├── samconfig.toml
├── package.json
├── package-lock.json
├── .gitignore
├── LICENSE
└── README.md
```

The backend handler contains the API routing, journey lifecycle, environmental assessment, check-in logic, and escalation workflows. Infrastructure resources and Lambda configuration are defined in the SAM template.

## Engineering principles

DuskGuard is built around a few important design decisions:

**Human-led emergency decisions**

The application does not use AI to determine whether someone is in danger. Emergency actions remain under the traveller's control, while the backend enforces deterministic workflow rules.

**Transparent environmental assessment**

The caution score uses identifiable weather and daylight conditions rather than presenting an opaque prediction as fact.

**Explicit journey states**

Journey creation, location updates, check-ins, help requests, escalation, and completion are represented through backend-managed state.

**Privacy-conscious design**

Location access should be consent-based and limited to what the journey workflow requires. Production deployment requires stronger authentication, authorization, retention, and data-protection controls.

## Current limitations and next steps

DuskGuard is a working MVP, not a production-ready emergency response service.

| Area | Current status |
|---|---|
| Weather assessment | Implemented |
| Journey management | Implemented |
| Location update API | Implemented |
| Check-in and extension workflow | Implemented |
| Backend escalation state | Implemented |
| Immediate help request | Implemented |
| In-app trusted-contact workflow | Supported by the frontend workflow |
| Background GPS tracking | Not implemented |
| Automated scheduled escalation | Not implemented |
| SMS and voice notifications | Not integrated |
| Production authentication and authorization | Not implemented |
| Production AWS deployment | Not yet configured |

The next development priorities include secure user authentication, background location capabilities, automated scheduling, reliable external notification delivery, and production-grade data protection.

**Important:** DuskGuard does not guarantee personal safety, continuous location tracking, or emergency-service response. Users should contact local emergency services when immediate assistance is required.

## Team

**DuskGuard — Built collaboratively**

- **Mounika Avuluri** — Backend development, serverless API implementation, AWS/SAM integration, and database workflows.
- **Charitha Kongara** — Frontend development, user interface, and application integration.

## Why DuskGuard?

Personal safety tools should not simply tell people to be careful. They should help people communicate, stay informed, and act when something does not go as planned.

DuskGuard brings environmental awareness and structured journey accountability into one experience, with a clear principle at its centre:

**A safer journey starts with awareness. Staying connected makes the difference.**

---

## License

This project is licensed under the [MIT License](LICENSE).
