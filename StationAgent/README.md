# Station Agent

This folder contains a reference Raspberry Pi station agent for the current Smart Pick System scope:

- no MQTT
- no camera
- no mandatory RFID
- HTTP polling to the backend
- load cell + IR + LED + buzzer + display

## What this agent does

1. Polls backend for station context.
2. Detects the current active step.
3. Lights the correct slot.
4. Waits for IR trigger and weight change.
5. Sends verification payload to backend.
6. Executes returned hardware actions.
7. Polls and acknowledges command queue items.

## Important note

This agent assumes the backend will expose these APIs:

- `GET /api/hardware-bridge/stations/:stationId/context`
- `POST /api/hardware-bridge/telemetry`
- `POST /api/hardware-bridge/sessions/:sessionId/steps/:stepId/verify`
- `GET /api/hardware-bridge/stations/:stationId/commands`
- `POST /api/hardware-bridge/commands/:commandId/ack`

The current backend does not yet contain those routes. This code is the station-side reference implementation for your hardware teammates.

## Files

- `main.py`: station agent runner
- `api_client.py`: backend API client
- `hardware.py`: hardware adapters
- `config.example.json`: example station configuration

## Run

1. Copy `config.example.json` to `config.json`
2. Fill real IDs and GPIO pins
3. Install dependencies

```bash
pip install requests
```

4. Start the agent

```bash
python main.py --config config.json
```

## Mock mode

If the Pi does not yet have real GPIO devices attached, set `"mock_mode": true` in config.
