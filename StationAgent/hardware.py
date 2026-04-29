import random
import time
from typing import Any, Dict, List, Optional, Tuple


class LoadSensor:
    def __init__(self, config: Dict[str, Any], mock_mode: bool = True) -> None:
        self.config = config
        self.mock_mode = mock_mode
        self.device_id = config["device_id"]
        self.device_code = config["device_code"]
        self.slot_id = config["slot_id"]
        self._mock_weight = 500.0

    def read_weight(self) -> float:
        if self.mock_mode:
            drift = random.uniform(-1.0, 1.0)
            self._mock_weight += drift
            return round(self._mock_weight, 3)

        # TODO: Replace with real HX711 integration on Raspberry Pi.
        raise NotImplementedError("Real load sensor integration is not implemented yet.")

    def simulate_pick(self, expected_weight_g: float) -> None:
        if self.mock_mode:
            self._mock_weight = max(0.0, self._mock_weight - expected_weight_g)


class IRSensor:
    def __init__(self, config: Dict[str, Any], mock_mode: bool = True) -> None:
        self.config = config
        self.mock_mode = mock_mode
        self.device_id = config["device_id"]
        self.device_code = config["device_code"]
        self.slot_id = config["slot_id"]
        self._mock_triggered = False

    def is_triggered(self) -> bool:
        if self.mock_mode:
            return self._mock_triggered

        # TODO: Replace with real GPIO read on Raspberry Pi.
        raise NotImplementedError("Real IR sensor integration is not implemented yet.")

    def set_mock_trigger(self, value: bool) -> None:
        self._mock_triggered = value


class LEDStrip:
    def __init__(self, config: Dict[str, Any], mock_mode: bool = True) -> None:
        self.config = config
        self.mock_mode = mock_mode
        self.device_id = config["device_id"]
        self.device_code = config["device_code"]
        self.slot_led_ranges = config.get("slot_led_ranges", {})

    def set_slot_color(
        self,
        slot_id: str,
        color: str,
        pattern: str = "solid",
        duration_ms: int = 0,
    ) -> None:
        if self.mock_mode:
            print(
                f"[LED] slot={slot_id} color={color} pattern={pattern} duration_ms={duration_ms}"
            )
            return

        # TODO: Replace with real WS2812B integration on Raspberry Pi.
        raise NotImplementedError("Real LED strip integration is not implemented yet.")

    def clear_all(self) -> None:
        if self.mock_mode:
            print("[LED] clear_all")
            return

        raise NotImplementedError("Real LED strip integration is not implemented yet.")


class Buzzer:
    def __init__(self, config: Dict[str, Any], mock_mode: bool = True) -> None:
        self.config = config
        self.mock_mode = mock_mode
        self.device_id = config["device_id"]
        self.device_code = config["device_code"]

    def buzz(self, pattern: str = "short_error", duration_ms: int = 1000) -> None:
        if self.mock_mode:
            print(f"[BUZZER] pattern={pattern} duration_ms={duration_ms}")
            return

        # TODO: Replace with real buzzer GPIO integration on Raspberry Pi.
        raise NotImplementedError("Real buzzer integration is not implemented yet.")


class Display:
    def __init__(self, config: Dict[str, Any], mock_mode: bool = True) -> None:
        self.config = config
        self.mock_mode = mock_mode
        self.device_id = config["device_id"]
        self.device_code = config["device_code"]

    def show_message(self, title: str, message: str) -> None:
        if self.mock_mode:
            print(f"[DISPLAY] {title}: {message}")
            return

        # TODO: Replace with real LCD / touchscreen integration.
        raise NotImplementedError("Real display integration is not implemented yet.")


def average(values: List[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def read_stable_weight(sensor: LoadSensor, sample_count: int, delay_sec: float = 0.05) -> float:
    samples = []
    for _ in range(sample_count):
        samples.append(sensor.read_weight())
        time.sleep(delay_sec)
    return round(average(samples), 3)


def build_hardware(
    config: Dict[str, Any],
    mock_mode: bool,
) -> Tuple[Dict[str, LoadSensor], Dict[str, IRSensor], List[LEDStrip], List[Buzzer], List[Display]]:
    devices = config.get("devices", {})

    load_sensors = {
        item["slot_id"]: LoadSensor(item, mock_mode=mock_mode)
        for item in devices.get("load_sensors", [])
    }
    ir_sensors = {
        item["slot_id"]: IRSensor(item, mock_mode=mock_mode)
        for item in devices.get("ir_sensors", [])
    }
    led_strips = [LEDStrip(item, mock_mode=mock_mode) for item in devices.get("led_strips", [])]
    buzzers = [Buzzer(item, mock_mode=mock_mode) for item in devices.get("buzzers", [])]
    displays = [Display(item, mock_mode=mock_mode) for item in devices.get("displays", [])]

    return load_sensors, ir_sensors, led_strips, buzzers, displays
