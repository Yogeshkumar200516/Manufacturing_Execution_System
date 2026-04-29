# Hardware Integration Guide

## Smart Pick System
## Scope: No MQTT, No Camera, No DB Changes

Date: 2026-04-27

This guide explains how to connect the hardware to your **existing software** with these decisions:

- no camera for now
- no MQTT for now
- RFID login remains optional
- no new DB tables are required
- we will use direct HTTP between a station hardware service and your backend

---

## 1. Final Answer First

### Do you need DB changes?

**No, not for the current scope.**

Your existing database already has enough structure for:

- hardware device registration
- trolley / pallet / slot mapping
- slot-to-part mapping
- sequence rules
- pick sessions
- pick events
- error logs
- overrides
- telemetry storage
- hardware commands

The important existing tables are:

- `hardware_devices`
- `hardware_telemetry`
- `hardware_commands`
- `trolleys`
- `pallets`
- `pallet_slots`
- `slot_part_mappings`
- `assembly_steps`
- `pick_sessions`
- `pick_events`
- `error_logs`

### Do you need backend code changes?

**Yes, a small amount of backend code is still needed.**

Reason:

- the DB already supports hardware
- the UI already supports mapping hardware
- but there is no dedicated runtime bridge yet for station hardware to talk automatically to the backend

So:

- **DB changes: no**
- **backend integration code: yes**
- **station hardware service: yes**

---

## 2. Best Architecture For Your Current Scope

Since you do **not** want MQTT right now, the cleanest solution is:

### Use one small station service on Raspberry Pi

Run a Python or Node.js service on the Raspberry Pi at each station.

That service will:

- read hardware inputs
- call your backend through HTTP
- receive the current step
- switch LED / buzzer / display
- send pick verification data

### Recommended current hardware set

Use these first:

- Raspberry Pi 4B
- load cell + HX711
- IR sensor
- WS2812B LED strip
- buzzer
- LCD / display
- optional RFID scanner later

### What this service will do

1. identify station
2. ask backend for active work/session/step
3. light the correct slot LED
4. wait for IR trigger and weight change
5. send sensor data to backend
6. backend decides pass/fail
7. station service performs LED/buzzer action from backend response
8. repeat for next step

---

## 3. Existing Database Already Supports This

## 3.1 What is already available

### `hardware_devices`

Stores:

- station
- device type
- device code
- status
- config JSON
- calibration JSON
- firmware version

### `pallet_slots`

Stores:

- load sensor device id
- LED device id
- IR sensor id

### `slot_part_mappings`

Stores:

- which part belongs to which slot
- expected RFID if needed later

### `assembly_steps`

Stores:

- expected slot
- expected part
- expected quantity
- expected weight
- tolerance
- LED color
- blink pattern
- display text
- voice prompt text

### `pick_events`

Stores:

- actual weight
- weight pass/fail
- RFID values
- barcode values
- IR triggered
- pick result
- hardware snapshot

### `hardware_telemetry`

Stores raw telemetry payloads if you want to log every hardware event.

### `hardware_commands`

Stores commands sent to station hardware if you want full command tracking.

---

## 4. What You Should Build Now

For your current stage, build these two things:

### A. Raspberry Pi station service

Suggested name:

- `station-agent`

Suggested language:

- Python

Why Python:

- easy GPIO libraries
- easy HX711 / LED / buzzer / IR integration
- simple HTTP requests

### B. Backend hardware bridge

Add a small set of APIs to your existing Express backend.

These APIs will be used by the Raspberry Pi service.

You do **not** need to redesign the main frontend pages.

---

## 5. Exact Integration Model

## 5.1 High-level flow

### Before production starts

1. Plant Manager creates station hierarchy.
2. Production Engineer registers devices in Hardware Mapping page.
3. Production Engineer creates trolley, pallet, slots.
4. Production Engineer maps parts to slots.
5. Production Engineer creates assembly sequence steps with:
   - slot
   - expected weight
   - LED rule
   - IR requirement
6. Line Supervisor creates and releases work order.
7. Line Supervisor assigns operator.

### During execution

1. Operator starts the session from software.
2. Station-agent asks backend for current active session and current step.
3. Backend returns:
   - session id
   - step id
   - slot id
   - expected part
   - expected weight
   - tolerance
   - LED instruction
   - display text
4. Station-agent lights correct LED.
5. Operator picks from that slot.
6. IR triggers.
7. Load cell value changes.
8. Station-agent sends measured data to backend.
9. Backend records `pick_events`.
10. Backend returns pass/fail.
11. Station-agent reacts:
   - pass -> blue flash / next step
   - fail -> red + buzzer

---

## 6. Step 1: Register Hardware In Existing Software

You already have this through:

- `Frontend/src/pages/ProductionEngineer/SlotHardwareMapping/HardwareMapping.jsx`
- `/api/hardware-mapping`

Below are the exact device payloads you should create.

## 6.1 Register Raspberry Pi

`POST /api/hardware-mapping/devices`

```json
{
  "station_id": "STATION_UUID",
  "device_type": "raspberry_pi",
  "device_code": "RPI-ST01",
  "label": "Station 01 Raspberry Pi",
  "mqtt_topic": null,
  "status": "online",
  "config": {
    "ip_address": "192.168.1.31",
    "agent_port": 7001,
    "os": "Raspberry Pi OS"
  },
  "calibration_data": {},
  "firmware_version": "1.0.0",
  "notes": "Main station controller",
  "is_active": true
}
```

## 6.2 Register Load Sensor

```json
{
  "station_id": "STATION_UUID",
  "device_type": "load_sensor",
  "device_code": "LOAD-ST01-SLOT01",
  "label": "Load Cell Slot 01",
  "mqtt_topic": null,
  "status": "online",
  "config": {
    "gpio_data_pin": 5,
    "gpio_clock_pin": 6,
    "sample_rate_hz": 10
  },
  "calibration_data": {
    "zero_offset": 812345,
    "scale_factor": -2280.5,
    "unit": "g"
  },
  "firmware_version": "1.0.0",
  "notes": "HX711 attached load cell",
  "is_active": true
}
```

## 6.3 Register IR Sensor

```json
{
  "station_id": "STATION_UUID",
  "device_type": "ir_sensor",
  "device_code": "IR-ST01-SLOT01",
  "label": "IR Sensor Slot 01",
  "mqtt_topic": null,
  "status": "online",
  "config": {
    "gpio_pin": 17,
    "active_state": 1
  },
  "calibration_data": {},
  "firmware_version": "1.0.0",
  "notes": "Break-beam sensor",
  "is_active": true
}
```

## 6.4 Register LED Strip

If one LED strip controls multiple slots, store mapping inside `config`.

```json
{
  "station_id": "STATION_UUID",
  "device_type": "led_strip",
  "device_code": "LED-ST01",
  "label": "Main LED Strip",
  "mqtt_topic": null,
  "status": "online",
  "config": {
    "gpio_pin": 18,
    "led_count": 60,
    "brightness": 0.4,
    "slot_led_ranges": {
      "SLOT_01_UUID": [0, 4],
      "SLOT_02_UUID": [5, 9],
      "SLOT_03_UUID": [10, 14]
    }
  },
  "calibration_data": {},
  "firmware_version": "1.0.0",
  "notes": "WS2812B strip",
  "is_active": true
}
```

## 6.5 Register Buzzer

```json
{
  "station_id": "STATION_UUID",
  "device_type": "buzzer",
  "device_code": "BUZZ-ST01",
  "label": "Station Buzzer",
  "mqtt_topic": null,
  "status": "online",
  "config": {
    "gpio_pin": 23,
    "active_state": 1
  },
  "calibration_data": {},
  "firmware_version": "1.0.0",
  "notes": "Error buzzer",
  "is_active": true
}
```

## 6.6 Register Display / LCD

```json
{
  "station_id": "STATION_UUID",
  "device_type": "display",
  "device_code": "DSP-ST01",
  "label": "Station Display",
  "mqtt_topic": null,
  "status": "online",
  "config": {
    "type": "hdmi_touchscreen",
    "resolution": "1024x600"
  },
  "calibration_data": {},
  "firmware_version": "1.0.0",
  "notes": "Operator display",
  "is_active": true
}
```

---

## 7. Step 2: Create Trolley / Pallet / Slot Mapping

These APIs already exist.

## 7.1 Create Trolley

`POST /api/hardware-mapping/trolleys`

```json
{
  "station_id": "STATION_UUID",
  "code": "TR-ST01-01",
  "name": "Trolley 1",
  "rfid_tag": "",
  "barcode": "TR-ST01-01",
  "description": "Main assembly trolley",
  "is_mobile": true,
  "is_active": true
}
```

## 7.2 Create Pallet

`POST /api/hardware-mapping/pallets`

```json
{
  "trolley_id": "TROLLEY_UUID",
  "pallet_code": "PAL-A",
  "label": "Pallet A",
  "position": 1,
  "rfid_tag": "",
  "led_device_id": "LED_DEVICE_UUID",
  "is_active": true
}
```

## 7.3 Create Slot

`POST /api/hardware-mapping/slots`

```json
{
  "pallet_id": "PALLET_UUID",
  "slot_code": "A1",
  "slot_label": "Bolt Bin A1",
  "slot_position": 1,
  "load_sensor_id": "LOAD_SENSOR_UUID",
  "led_device_id": "LED_DEVICE_UUID",
  "ir_sensor_id": "IR_SENSOR_UUID",
  "capacity": 1,
  "is_active": true
}
```

## 7.4 Map Part To Slot

`POST /api/hardware-mapping/slot-mappings`

```json
{
  "slot_id": "SLOT_UUID",
  "part_id": "PART_UUID",
  "variant_id": null,
  "quantity": 1,
  "rfid_expected": "",
  "valid_from": null,
  "valid_until": "",
  "notes": "Primary mapped part for slot A1"
}
```

For your current no-RFID hardware verification stage:

- keep `rfid_expected` blank

---

## 8. Step 3: Define Sequence Rules Properly

Your assembly sequence page already supports the fields needed.

For each step, configure:

- `slot_id`
- `expected_quantity`
- `expected_weight_g`
- `weight_tolerance_pct`
- `led_color`
- `led_blink_pattern`
- `display_text`
- `allow_override`

For now:

- use `weight` or `combined`
- keep `expected_rfid` blank if RFID is not used
- keep camera fields unused

### Example step meaning

Step 1:

- part: CAT Bolt M8
- slot: A1
- expected weight: 120 g
- tolerance: 5%
- LED color: green
- display text: "Pick 1 bolt from A1"

This is enough for the Pi service to validate using:

- IR trigger
- weight difference

---

## 9. Backend Changes You Need

You do **not** need DB changes, but you do need a **hardware bridge** in backend.

## 9.1 Recommended new routes

Add a new route file, for example:

- `Backend/src/routes/hardwareBridgeRoutes.js`

Add a new controller:

- `Backend/src/controllers/hardwareBridgeController.js`

### Recommended endpoints

#### 1. Get station runtime context

`GET /api/hardware-bridge/stations/:stationId/context`

Purpose:

- Raspberry Pi asks backend: what is the active session and what is the current step?

#### 2. Send telemetry

`POST /api/hardware-bridge/telemetry`

Purpose:

- store raw hardware events into `hardware_telemetry`

#### 3. Submit verified pick event from hardware

`POST /api/hardware-bridge/sessions/:sessionId/steps/:stepId/verify`

Purpose:

- Raspberry Pi sends weight + IR data
- backend decides pass/fail
- backend writes `pick_events`
- backend returns next hardware action

#### 4. Get pending commands

`GET /api/hardware-bridge/stations/:stationId/commands`

Purpose:

- station-agent polls pending LED/buzzer/display commands

#### 5. Acknowledge command

`POST /api/hardware-bridge/commands/:commandId/ack`

Purpose:

- store command execution result in `hardware_commands`

---

## 10. Exact JSON Formats For Runtime Hardware Data

These are the most important payloads for your integration.

## 10.1 Station context response

Backend should return something like:

```json
{
  "success": true,
  "data": {
    "station": {
      "id": "STATION_UUID",
      "code": "ST01",
      "name": "Station 01"
    },
    "session": {
      "id": "SESSION_UUID",
      "wo_id": "WO_UUID",
      "wo_number": "WO-10025",
      "sequence_id": "SEQ_UUID",
      "operator_id": "USER_UUID",
      "operator_name": "Amit Kumar"
    },
    "current_step": {
      "id": "STEP_UUID",
      "step_no": 1,
      "step_name": "Pick bolt",
      "part_id": "PART_UUID",
      "part_number": "CAT-BOLT-01",
      "part_name": "M8 Bolt",
      "slot_id": "SLOT_UUID",
      "slot_code": "A1",
      "slot_label": "Bolt Bin A1",
      "expected_quantity": 1,
      "expected_weight_g": 120.0,
      "weight_tolerance_pct": 5.0,
      "led_color": "green",
      "led_blink_pattern": "solid",
      "display_text": "Pick 1 bolt from A1",
      "allow_override": true
    }
  }
}
```

---

## 10.2 Telemetry payload

`POST /api/hardware-bridge/telemetry`

```json
{
  "station_id": "STATION_UUID",
  "device_id": "LOAD_SENSOR_UUID",
  "topic": "http-load-sensor",
  "payload": {
    "event": "weight_reading",
    "slot_id": "SLOT_UUID",
    "weight_g": 118.8,
    "raw_adc": 812231,
    "captured_at": "2026-04-27T10:45:12.320Z"
  }
}
```

IR telemetry:

```json
{
  "station_id": "STATION_UUID",
  "device_id": "IR_SENSOR_UUID",
  "topic": "http-ir-sensor",
  "payload": {
    "event": "ir_trigger",
    "slot_id": "SLOT_UUID",
    "triggered": true,
    "captured_at": "2026-04-27T10:45:12.410Z"
  }
}
```

You can log these events without changing schema because `hardware_telemetry.payload` is already JSONB.

---

## 10.3 Pick verification payload from hardware

This is the core request.

`POST /api/hardware-bridge/sessions/:sessionId/steps/:stepId/verify`

```json
{
  "station_id": "STATION_UUID",
  "step_id": "STEP_UUID",
  "verification_method": "combined",
  "sensor_payload": {
    "slot_id": "SLOT_UUID",
    "ir_triggered": true,
    "actual_weight_g": 118.8,
    "weight_before_g": 540.2,
    "weight_after_g": 421.4,
    "weight_delta_g": 118.8,
    "captured_at": "2026-04-27T10:45:13.200Z"
  }
}
```

Backend should transform that into the existing `pick_events` logic using:

- `actual_weight_g`
- `ir_triggered`
- `verification_method`
- `pick_result`

If pass:

```json
{
  "success": true,
  "data": {
    "result": "pass",
    "pick_event_id": "PICK_EVENT_UUID",
    "session_complete": false,
    "next_step": {
      "id": "NEXT_STEP_UUID",
      "step_no": 2,
      "slot_id": "NEXT_SLOT_UUID",
      "slot_code": "A2",
      "expected_weight_g": 85.0,
      "weight_tolerance_pct": 5.0,
      "display_text": "Pick 1 washer from A2"
    },
    "hardware_actions": [
      {
        "type": "led",
        "target_slot_id": "SLOT_UUID",
        "color": "blue",
        "pattern": "pulse",
        "duration_ms": 800
      },
      {
        "type": "led",
        "target_slot_id": "NEXT_SLOT_UUID",
        "color": "green",
        "pattern": "solid",
        "duration_ms": 0
      }
    ]
  }
}
```

If fail:

```json
{
  "success": true,
  "data": {
    "result": "fail",
    "pick_event_id": "PICK_EVENT_UUID",
    "session_complete": false,
    "reason": "weight_out_of_tolerance",
    "expected_weight_g": 120.0,
    "actual_weight_g": 98.0,
    "hardware_actions": [
      {
        "type": "led",
        "target_slot_id": "SLOT_UUID",
        "color": "red",
        "pattern": "fast_blink",
        "duration_ms": 0
      },
      {
        "type": "buzzer",
        "device_code": "BUZZ-ST01",
        "pattern": "short_error",
        "duration_ms": 1500
      }
    ]
  }
}
```

---

## 10.4 Command queue payload

If you want backend-tracked commands, use `hardware_commands`.

`GET /api/hardware-bridge/stations/:stationId/commands`

Response:

```json
{
  "success": true,
  "data": [
    {
      "id": "CMD_UUID_1",
      "device_id": "LED_DEVICE_UUID",
      "command_type": "led",
      "payload": {
        "slot_id": "SLOT_UUID",
        "color": "green",
        "pattern": "solid",
        "duration_ms": 0
      },
      "status": "pending"
    },
    {
      "id": "CMD_UUID_2",
      "device_id": "DISPLAY_UUID",
      "command_type": "display",
      "payload": {
        "title": "Step 1",
        "message": "Pick 1 bolt from A1"
      },
      "status": "pending"
    }
  ]
}
```

Ack request:

`POST /api/hardware-bridge/commands/:commandId/ack`

```json
{
  "status": "acknowledged",
  "ack_payload": {
    "executed_at": "2026-04-27T10:45:12.000Z",
    "device_response": "ok"
  }
}
```

---

## 11. Reusing Existing `pick-events` Table Properly

This is how your no-MQTT hardware flow should map to the existing table:

### Load cell

Map to:

- `actual_weight_g`
- `weight_delta_g`
- `weight_pass`

### IR sensor

Map to:

- `ir_triggered`

### RFID later

Map to:

- `rfid_scanned`
- `rfid_match`

### Camera later

Map to:

- `camera_result`
- `camera_confidence`
- `camera_snapshot_url`

### Raw hardware data

Store extra details in:

- `hardware_snapshot`

Example `hardware_snapshot`:

```json
{
  "slot_id": "SLOT_UUID",
  "weight_before_g": 540.2,
  "weight_after_g": 421.4,
  "sensor_sample_count": 8,
  "ir_triggered": true,
  "load_sensor_code": "LOAD-ST01-SLOT01",
  "ir_sensor_code": "IR-ST01-SLOT01"
}
```

This uses your existing schema without any DB change.

---

## 12. Recommended Station-Agent Logic

## 12.1 Polling loop

Every 300-500 ms:

1. get station context
2. if new step, update LED/display
3. read sensors continuously
4. when IR is triggered:
   - read stable weight before
   - read stable weight after
   - calculate delta
   - send verify request
5. react to backend response

## 12.2 Sensor rules

### Weight rule

Use:

- `picked_weight = weight_before - weight_after`

Then compare with:

- `expected_weight_g`
- `weight_tolerance_pct`

### IR rule

Only submit a pick when:

- IR changes from `false` to `true`
- and a measurable weight change happened

This avoids accidental noise.

## 12.3 Recommended local validation

Before calling backend:

- ignore noise under 2-3 g
- take 5-10 samples and average them
- only treat as pick when IR trigger and stable delta both happen

---

## 13. Exact Minimal Backend Logic You Need

Below is the simplest safe backend behavior.

## 13.1 Context API logic

For station id:

1. find active `pick_sessions` for the station where `is_complete = false`
2. load all `assembly_steps` in order
3. find latest successful or failed `pick_events`
4. select current pending step
5. return current step details and expected slot data

## 13.2 Verify API logic

When verify request arrives:

1. confirm session belongs to station
2. confirm step is current active step
3. compute `actual_weight_g`
4. compare against expected weight + tolerance
5. confirm `ir_triggered = true`
6. set:
   - `pick_result = pass` if valid
   - `pick_result = fail` if invalid
7. insert into `pick_events`
8. if fail, insert `error_logs`
9. if pass, move to next step
10. return hardware actions for LED/buzzer/display

## 13.3 Command tracking logic

When backend decides station action:

1. insert row into `hardware_commands`
2. station-agent polls pending commands
3. station-agent executes command
4. station-agent sends ack

This is optional but recommended because it gives you a clean trace of:

- which LED command was sent
- whether buzzer command executed
- when display was updated

---

## 14. How To Use It Without MQTT Right Now

This is the exact practical approach:

### Mode

- frontend remains as main software UI
- backend remains central logic
- Raspberry Pi uses **HTTP polling**

### Polling frequencies

- station context: every 500 ms
- command queue: every 300 ms
- heartbeat/telemetry: every 2-5 sec

### Why this is okay for now

For event/demo level integration:

- simple to build
- easy to debug
- no broker setup needed
- works with your current backend style

Later, you can replace HTTP polling with MQTT and keep the same database.

---

## 15. Recommended Files To Add

You do not need DB changes, but these files should be added:

### Backend

- `Backend/src/routes/hardwareBridgeRoutes.js`
- `Backend/src/controllers/hardwareBridgeController.js`

Optional helper:

- `Backend/src/services/hardwareCommandService.js`

### Raspberry Pi station side

Create a new folder, for example:

- `StationAgent/`

Suggested files:

- `StationAgent/main.py`
- `StationAgent/config.json`
- `StationAgent/load_cell.py`
- `StationAgent/ir_sensor.py`
- `StationAgent/led_strip.py`
- `StationAgent/buzzer.py`
- `StationAgent/display.py`
- `StationAgent/api_client.py`

---

## 16. Suggested `config.json` For Raspberry Pi

```json
{
  "backend_base_url": "http://192.168.1.20:5000",
  "station_id": "STATION_UUID",
  "poll_interval_ms": 500,
  "command_poll_interval_ms": 300,
  "telemetry_interval_ms": 3000,
  "devices": {
    "load_sensors": [
      {
        "device_code": "LOAD-ST01-SLOT01",
        "slot_id": "SLOT_01_UUID",
        "data_pin": 5,
        "clock_pin": 6,
        "scale_factor": -2280.5,
        "zero_offset": 812345
      }
    ],
    "ir_sensors": [
      {
        "device_code": "IR-ST01-SLOT01",
        "slot_id": "SLOT_01_UUID",
        "gpio_pin": 17
      }
    ],
    "led_strip": {
      "device_code": "LED-ST01",
      "gpio_pin": 18,
      "led_count": 60,
      "slot_led_ranges": {
        "SLOT_01_UUID": [0, 4]
      }
    },
    "buzzer": {
      "device_code": "BUZZ-ST01",
      "gpio_pin": 23
    }
  }
}
```

---

## 17. Testing Plan

Test in this exact order:

### Stage 1: Software mapping validation

1. create station
2. create hardware devices
3. create trolley / pallet / slot
4. map part to slot
5. create sequence using that slot
6. release work order
7. assign operator

### Stage 2: Static station-agent validation

8. station-agent fetches active context
9. correct slot LED glows
10. display shows instruction

### Stage 3: Sensor validation

11. IR trigger is detected
12. load-cell weight delta is computed
13. verify API receives payload

### Stage 4: Result validation

14. correct pick -> pass event in DB
15. wrong pick -> fail event in DB
16. fail event creates error log
17. dashboard reflects updated station state

### Stage 5: Flow validation

18. next step loads automatically
19. session completes
20. work order completed quantity updates

---

## 18. What You Should Not Change Right Now

For your current scope, do **not** add these yet:

- MQTT broker
- camera pipeline
- barcode scanner pipeline
- voice assistant conversation
- RFID mandatory logic

Keep the system focused on:

- load cell
- IR
- LED
- buzzer
- display
- HTTP integration

That will give you a stable working demo faster.

---

## 19. Final Recommendation

The cleanest current solution for your project is:

- keep existing DB exactly as it is
- keep existing frontend pages
- add a small backend hardware bridge
- add one Raspberry Pi station-agent
- use direct HTTP polling instead of MQTT for now
- use load-cell + IR as your first real verification pair
- use LED + buzzer + display as operator feedback outputs

This gives you a **real connected hardware-software smart pick system** without forcing DB redesign or MQTT setup right now.

---

## 20. One-Line Final Answer

Yes, you can connect the hardware to your current software **without changing the existing DB**, but you need:

1. proper device registration and slot mapping in your current UI,
2. a small backend hardware-bridge API,
3. a Raspberry Pi station-agent that sends HTTP JSON payloads for sensor data and receives step/action instructions.
