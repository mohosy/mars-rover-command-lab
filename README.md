<div align="center">
  <img src="docs/hero.svg" alt="Mars Rover Command Lab Hero" width="100%" />
</div>

# Mars Rover Command Lab

Recruiter-facing robotics control project simulating rover teleoperation and autonomous mission execution.

## Core capabilities

- Terrain generation with risk classes (`flat`, `sand`, `rock`, `hazard`)
- A* autonomous route planning to operator-selected goal
- Command queue model (`MOVE_TO`, `MOVE_FORWARD`, `TURN_LEFT`, `TURN_RIGHT`)
- Rover finite-state behavior (`IDLE`, `MANUAL`, `AUTONOMOUS`, `SAFE_MODE`)
- Hazard-triggered safe mode and recovery gating
- Live telemetry tracking: battery, temperature, signal, mission distance
- Mission log and queue introspection

## Why this is strong for recruiters

- Shows practical autonomy + controls integration
- Demonstrates algorithmic path planning and systems-state design
- Includes safety constraints and operational observability
- Has deterministic unit tests for planner and control logic

## Run locally

```bash
cd /Users/mo/Downloads/mars-rover-command-lab
python3 -m http.server 8822
```

Open: `http://127.0.0.1:8822`

## Tests

```bash
cd /Users/mo/Downloads/mars-rover-command-lab
npm test
```

## Key files

- `/Users/mo/Downloads/mars-rover-command-lab/index.html`
- `/Users/mo/Downloads/mars-rover-command-lab/styles.css`
- `/Users/mo/Downloads/mars-rover-command-lab/src/grid.js`
- `/Users/mo/Downloads/mars-rover-command-lab/src/planner.js`
- `/Users/mo/Downloads/mars-rover-command-lab/src/rover.js`
- `/Users/mo/Downloads/mars-rover-command-lab/src/app.js`
- `/Users/mo/Downloads/mars-rover-command-lab/tests/planner.test.mjs`
- `/Users/mo/Downloads/mars-rover-command-lab/tests/rover.test.mjs`
