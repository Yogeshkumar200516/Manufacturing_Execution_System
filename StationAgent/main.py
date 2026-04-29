import argparse
import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

from api_client import BackendClient
from hardware import build_hardware, read_stable_weight


@dataclass
class ActiveStepState:
    session_id: str
    step_id: str
    slot_id: str
    step_no: int


class StationAgent:
    def __init__(self, config: Dict[str, Any]) -> None:
        self.config = config
        self.station_id = config["station_id"]
        self.mock_mode = bool(config.get("mock_mode", True))
        self.poll_interval_sec = int(config.get("poll_interval_ms", 500)) / 1000.0
        self.command_poll_interval_sec = int(config.get("command_poll_interval_ms", 400)) / 1000.0
        self.telemetry_interval_sec = int(config.get("telemetry_interval_ms", 3000)) / 1000.0
        self.weight_noise_threshold_g = float(config.get("weight_noise_threshold_g", 3.0))
        self.stable_sample_count = int(config.get("stable_sample_count", 5))

        self.client = BackendClient(
            base_url=config["backend_base_url"],
            token=config.get("backend_token", ""),
        )
        (
            self.load_sensors,
            self.ir_sensors,
            self.led_strips,
            self.buzzers,
            self.displays,
        ) = build_hardware(config, mock_mode=self.mock_mode)

        self.current_step_state: Optional[ActiveStepState] = None
        self.last_command_poll_at = 0.0
        self.last_telemetry_at = 0.0

    def run(self) -> None:
        print(f"[AGENT] station={self.station_id} mock_mode={self.mock_mode}")
        while True:
            try:
                self.tick()
            except Exception as error:  # noqa: BLE001
                print(f"[AGENT] error: {error}")
                time.sleep(1.0)

    def tick(self) -> None:
        context_payload = self.client.get_station_context(self.station_id)
        context = context_payload.get("data", {})
        session = context.get("session")
        step = context.get("current_step")

        if not session or not step:
            self.handle_idle_state()
            self.poll_commands_if_due()
            self.send_heartbeat_if_due()
            time.sleep(self.poll_interval_sec)
            return

        active_state = ActiveStepState(
            session_id=session["id"],
            step_id=step["id"],
            slot_id=step["slot_id"],
            step_no=int(step["step_no"]),
        )

        if self.is_new_step(active_state):
            self.apply_step_guidance(step)
            self.current_step_state = active_state

        self.evaluate_pick_if_ready(session, step)
        self.poll_commands_if_due()
        self.send_heartbeat_if_due()
        time.sleep(self.poll_interval_sec)

    def is_new_step(self, next_state: ActiveStepState) -> bool:
        return self.current_step_state != next_state

    def handle_idle_state(self) -> None:
        if self.current_step_state is not None:
            for led in self.led_strips:
                led.clear_all()
            for display in self.displays:
                display.show_message("Station Idle", "No active session on this station.")
            self.current_step_state = None

    def apply_step_guidance(self, step: Dict[str, Any]) -> None:
        slot_id = step["slot_id"]
        color = step.get("led_color", "green")
        pattern = step.get("led_blink_pattern", "solid")
        message = step.get("display_text") or step.get("instruction_text") or "Follow current pick step"

        for led in self.led_strips:
            led.clear_all()
            led.set_slot_color(slot_id, color=color, pattern=pattern, duration_ms=0)

        for display in self.displays:
            display.show_message(f"Step {step['step_no']}", message)

        print(f"[STEP] step_no={step['step_no']} slot={slot_id} message={message}")

    def evaluate_pick_if_ready(self, session: Dict[str, Any], step: Dict[str, Any]) -> None:
        slot_id = step["slot_id"]
        ir_sensor = self.ir_sensors.get(slot_id)
        load_sensor = self.load_sensors.get(slot_id)

        if ir_sensor is None or load_sensor is None:
            return

        triggered = ir_sensor.is_triggered()
        if not triggered:
            return

        weight_before = read_stable_weight(load_sensor, self.stable_sample_count)

        if self.mock_mode:
            expected_weight = float(step.get("expected_weight_g") or 0.0)
            if expected_weight > 0:
                load_sensor.simulate_pick(expected_weight)

        time.sleep(0.3)
        weight_after = read_stable_weight(load_sensor, self.stable_sample_count)
        picked_weight = round(weight_before - weight_after, 3)

        if abs(picked_weight) < self.weight_noise_threshold_g:
            print(
                f"[PICK] ignored noise slot={slot_id} picked_weight={picked_weight} threshold={self.weight_noise_threshold_g}"
            )
            if self.mock_mode:
                ir_sensor.set_mock_trigger(False)
            return

        payload = {
            "station_id": self.station_id,
            "step_id": step["id"],
            "verification_method": "combined",
            "sensor_payload": {
                "slot_id": slot_id,
                "ir_triggered": True,
                "actual_weight_g": picked_weight,
                "weight_before_g": weight_before,
                "weight_after_g": weight_after,
                "weight_delta_g": picked_weight,
                "captured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            },
        }

        print(f"[VERIFY] payload={json.dumps(payload)}")
        verify_result = self.client.verify_step(session["id"], step["id"], payload)
        self.execute_verify_actions(verify_result.get("data", {}), step)

        telemetry_device_id = load_sensor.device_id
        self.client.send_telemetry(
            station_id=self.station_id,
            device_id=telemetry_device_id,
            topic="http-combined-pick",
            payload=payload["sensor_payload"],
        )

        if self.mock_mode:
            ir_sensor.set_mock_trigger(False)

    def execute_verify_actions(self, result: Dict[str, Any], step: Dict[str, Any]) -> None:
        outcome = result.get("result")
        print(f"[VERIFY] result={outcome}")

        for action in result.get("hardware_actions", []):
            self.execute_action(action)

        if outcome == "fail" and not result.get("hardware_actions"):
            slot_id = step["slot_id"]
            for led in self.led_strips:
                led.set_slot_color(slot_id, color="red", pattern="fast_blink", duration_ms=0)
            for buzzer in self.buzzers:
                buzzer.buzz(pattern="short_error", duration_ms=1500)

        if outcome == "pass" and not result.get("hardware_actions"):
            slot_id = step["slot_id"]
            for led in self.led_strips:
                led.set_slot_color(slot_id, color="blue", pattern="pulse", duration_ms=800)

    def execute_action(self, action: Dict[str, Any]) -> None:
        action_type = action.get("type")

        if action_type == "led":
            slot_id = action["target_slot_id"]
            color = action.get("color", "green")
            pattern = action.get("pattern", "solid")
            duration_ms = int(action.get("duration_ms", 0))
            for led in self.led_strips:
                led.set_slot_color(slot_id, color=color, pattern=pattern, duration_ms=duration_ms)
            return

        if action_type == "buzzer":
            pattern = action.get("pattern", "short_error")
            duration_ms = int(action.get("duration_ms", 1000))
            for buzzer in self.buzzers:
                buzzer.buzz(pattern=pattern, duration_ms=duration_ms)
            return

        if action_type == "display":
            title = action.get("title", "Instruction")
            message = action.get("message", "")
            for display in self.displays:
                display.show_message(title, message)

    def poll_commands_if_due(self) -> None:
        now = time.time()
        if now - self.last_command_poll_at < self.command_poll_interval_sec:
            return

        commands = self.client.get_pending_commands(self.station_id)
        for command in commands:
            ack = {"device_code": "station-agent", "result": "ok"}
            try:
                self.execute_command(command)
                self.client.acknowledge_command(command["id"], "acknowledged", ack)
            except Exception as error:  # noqa: BLE001
                self.client.acknowledge_command(
                    command["id"],
                    "failed",
                    {"device_code": "station-agent", "error": str(error)},
                )
        self.last_command_poll_at = now

    def execute_command(self, command: Dict[str, Any]) -> None:
        command_type = command.get("command_type")
        payload = command.get("payload", {})

        if command_type == "led":
            self.execute_action(
                {
                    "type": "led",
                    "target_slot_id": payload["slot_id"],
                    "color": payload.get("color", "green"),
                    "pattern": payload.get("pattern", "solid"),
                    "duration_ms": payload.get("duration_ms", 0),
                }
            )
            return

        if command_type == "buzzer":
            self.execute_action(
                {
                    "type": "buzzer",
                    "pattern": payload.get("pattern", "short_error"),
                    "duration_ms": payload.get("duration_ms", 1000),
                }
            )
            return

        if command_type == "display":
            self.execute_action(
                {
                    "type": "display",
                    "title": payload.get("title", "Instruction"),
                    "message": payload.get("message", ""),
                }
            )

    def send_heartbeat_if_due(self) -> None:
        now = time.time()
        if now - self.last_telemetry_at < self.telemetry_interval_sec:
            return

        self.client.send_telemetry(
            station_id=self.station_id,
            device_id=self.config["devices"]["displays"][0]["device_id"],
            topic="station-heartbeat",
            payload={
                "event": "heartbeat",
                "station_id": self.station_id,
                "mock_mode": self.mock_mode,
                "active_step": self.current_step_state.step_id if self.current_step_state else None,
                "captured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            },
        )
        self.last_telemetry_at = now


def load_config(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def main() -> None:
    parser = argparse.ArgumentParser(description="Smart Pick System station agent")
    parser.add_argument("--config", required=True, help="Path to station config JSON")
    args = parser.parse_args()

    config = load_config(Path(args.config))
    agent = StationAgent(config)
    agent.run()


if __name__ == "__main__":
    main()
