# Hardware JSON Contracts

These are the JSON contracts you can hand over to your hardware teammates.

## 1. Important correction to your flow

Your flow is **mostly correct**, but not fully.

### Correct part

Yes, the hardware records created in software must be linked to the real physical hardware.

Yes, your teammates can use Raspberry Pi and Python to send data into the software.

Yes, JSON is the main contract between software and hardware.

### Small correction

You should not give them **only JSON examples**.

You must give them these 4 things together:

1. the JSON format
2. the endpoint URL
3. the exact meaning of each field
4. the station/device/slot IDs from your software

Without the real IDs from your software, the hardware team cannot connect correctly.

---

## 2. Mapping rule between software and real hardware

The mapping is:

- software `hardware_devices.id` -> real device identity inside Pi config
- software `hardware_devices.device_code` -> human-readable hardware label
- software `pallet_slots.id` -> the physical slot on trolley/pallet
- software `stations.id` -> the physical station

So yes, after you create records in the software, those records must be mapped into the Raspberry Pi configuration.

Example:

```json
{
  "station_id": "2a4efb12-7f62-41ba-a8f4-20f6b9d8a091",
  "devices": {
    "load_sensors": [
      {
        "device_id": "6f3b4f48-d7cc-4613-bfd5-bd4980eafc59",
        "device_code": "LOAD-ST01-SLOT01",
        "slot_id": "f6a6f12d-b91d-4e53-8b88-65b43d179af3",
        "data_pin": 5,
        "clock_pin": 6
      }
    ]
  }
}
```

That means:

- `station_id` came from your software DB
- `device_id` came from your software DB
- `slot_id` came from your software DB
- only `data_pin` and `clock_pin` come from the hardware side

---

## 3. JSON for creating hardware device records in software

These are the payloads you can use from software side.

### Raspberry Pi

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

### Load Sensor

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

### IR Sensor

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

### LED Strip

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
    "brightness": 0.4
  },
  "calibration_data": {},
  "firmware_version": "1.0.0",
  "notes": "WS2812B strip",
  "is_active": true
}
```

### Buzzer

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

### Display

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

## 4. JSON for runtime station context response

This is what backend should return to Raspberry Pi.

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

## 5. JSON for telemetry from Raspberry Pi to backend

### Weight telemetry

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

### IR telemetry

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

### Heartbeat telemetry

```json
{
  "station_id": "STATION_UUID",
  "device_id": "DISPLAY_UUID",
  "topic": "station-heartbeat",
  "payload": {
    "event": "heartbeat",
    "station_id": "STATION_UUID",
    "mock_mode": false,
    "active_step": "STEP_UUID",
    "captured_at": "2026-04-27T10:45:10.000Z"
  }
}
```

---

## 6. JSON for pick verification from Raspberry Pi to backend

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

---

## 7. JSON for backend response after verification

### Pass response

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

### Fail response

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

## 8. JSON for command queue polling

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

Command ack:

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

## 9. What you should give your teammates

Give them these files and items:

1. [config.example.json](/d:/Caterpillar_Event/StationAgent/config.example.json:1)
2. [main.py](/d:/Caterpillar_Event/StationAgent/main.py:1)
3. [api_client.py](/d:/Caterpillar_Event/StationAgent/api_client.py:1)
4. [hardware.py](/d:/Caterpillar_Event/StationAgent/hardware.py:1)
5. this JSON contract document
6. the actual IDs exported from your software:
   - station id
   - slot ids
   - device ids
   - step ids during testing

---

## 10. Final conclusion

Yes, your main flow is correct:

- you create hardware records in software
- those software records must be mapped to real hardware
- teammates use Raspberry Pi + Python to send data
- JSON is the contract

The only correction is this:

- do not give them only JSON examples
- give them JSON + endpoint definitions + actual software IDs + Python station-agent code
