-- ============================================================
--  CATERPILLAR SMART ASSISTIVE PART PICK SYSTEM
--  MES Database Schema — PostgreSQL (FIXED)
--  Fix summary:
--    1. hardware_telemetry  — BIGSERIAL PK replaced with composite (id, received_at)
--    2. pick_events         — UUID PK replaced with composite (id, created_at)
--    3. audit_logs          — BIGSERIAL PK replaced with composite (id, created_at)
--    4. All FK references to those PKs updated accordingly
--    5. hardware_telemetry / pick_events / audit_logs monthly partitions
--       extended to cover 2025-01 through 2025-12
-- ============================================================

-- Enable useful extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
--  SECTION 1: ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('plant_manager', 'production_engineer', 'line_supervisor', 'operator');
CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended');

CREATE TYPE work_order_status AS ENUM ('draft', 'released', 'in_progress', 'paused', 'completed', 'cancelled', 'on_hold');
CREATE TYPE shift_type AS ENUM ('morning', 'afternoon', 'night', 'general');

CREATE TYPE pick_result AS ENUM ('pass', 'fail', 'override', 'skipped', 'timeout');
CREATE TYPE verification_method AS ENUM ('weight', 'rfid', 'barcode', 'camera', 'ir', 'manual', 'combined');

CREATE TYPE error_severity AS ENUM ('info', 'warning', 'critical', 'fatal');
CREATE TYPE error_source AS ENUM ('load_sensor', 'ir_sensor', 'rfid_scanner', 'barcode_scanner', 'camera', 'push_button', 'software', 'timeout', 'manual');
CREATE TYPE error_status AS ENUM ('open', 'acknowledged', 'resolved', 'escalated');

CREATE TYPE hardware_type AS ENUM ('raspberry_pi', 'led_strip', 'load_sensor', 'ir_sensor', 'rfid_scanner', 'barcode_scanner', 'camera', 'buzzer', 'push_button', 'display', 'lcd');
CREATE TYPE hardware_status AS ENUM ('online', 'offline', 'error', 'maintenance', 'unknown');
CREATE TYPE led_color AS ENUM ('green', 'red', 'yellow', 'blue', 'white', 'off');

CREATE TYPE station_status AS ENUM ('idle', 'active', 'error', 'maintenance', 'offline');
CREATE TYPE alert_type AS ENUM ('wrong_part', 'missing_part', 'weight_mismatch', 'rfid_mismatch', 'camera_fail', 'operator_override', 'hardware_fault', 'sequence_skip');
CREATE TYPE override_reason AS ENUM ('hardware_malfunction', 'part_shortage', 'supervisor_decision', 'emergency', 'calibration_issue', 'other');

CREATE TYPE audit_action AS ENUM ('create', 'update', 'delete', 'login', 'logout', 'override', 'export', 'config_change', 'user_assign');

-- ============================================================
--  SECTION 2: USERS & AUTHENTICATION
-- ============================================================

CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id         VARCHAR(50) UNIQUE NOT NULL,
    username            VARCHAR(100) UNIQUE NOT NULL,
    email               VARCHAR(255) UNIQUE,
    password_hash       TEXT NOT NULL,
    full_name           VARCHAR(255) NOT NULL,
    role                user_role NOT NULL,
    status              user_status NOT NULL DEFAULT 'active',
    rfid_tag            VARCHAR(100) UNIQUE,
    phone               VARCHAR(20),
    avatar_url          TEXT,
    last_login_at       TIMESTAMPTZ,
    password_changed_at TIMESTAMPTZ,
    failed_login_count  INTEGER DEFAULT 0,
    locked_until        TIMESTAMPTZ,
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE TABLE user_sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id),
    token_hash      TEXT NOT NULL,
    ip_address      INET,
    user_agent      TEXT,
    station_id      UUID,                                     -- FK added after stations table
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_shift_assignments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id),
    station_id      UUID,                                     -- FK added after stations table
    shift           shift_type NOT NULL,
    shift_date      DATE NOT NULL,
    start_time      TIMESTAMPTZ,
    end_time        TIMESTAMPTZ,
    notes           TEXT,
    assigned_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, station_id, shift_date, shift)
);

-- ============================================================
--  SECTION 3: PLANT & STATION HIERARCHY
-- ============================================================

CREATE TABLE plants (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code            VARCHAR(20) UNIQUE NOT NULL,
    name            VARCHAR(255) NOT NULL,
    location        VARCHAR(255),
    timezone        VARCHAR(50) DEFAULT 'Asia/Kolkata',
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE production_lines (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plant_id        UUID NOT NULL REFERENCES plants(id),
    code            VARCHAR(50) UNIQUE NOT NULL,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stations (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    line_id         UUID NOT NULL REFERENCES production_lines(id),
    code            VARCHAR(50) UNIQUE NOT NULL,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    status          station_status NOT NULL DEFAULT 'idle',
    ip_address      INET,
    mqtt_topic_prefix VARCHAR(100),
    location_notes  TEXT,
    display_config  JSONB,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_sessions
    ADD CONSTRAINT fk_session_station FOREIGN KEY (station_id) REFERENCES stations(id);

ALTER TABLE user_shift_assignments
    ADD CONSTRAINT fk_shift_station FOREIGN KEY (station_id) REFERENCES stations(id);

-- ============================================================
--  SECTION 4: HARDWARE REGISTRY
-- ============================================================

CREATE TABLE hardware_devices (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_id          UUID NOT NULL REFERENCES stations(id),
    device_type         hardware_type NOT NULL,
    device_code         VARCHAR(100) UNIQUE NOT NULL,
    label               VARCHAR(255),
    mqtt_topic          VARCHAR(255),
    status              hardware_status NOT NULL DEFAULT 'unknown',
    config              JSONB,
    calibration_data    JSONB,
    last_heartbeat_at   TIMESTAMPTZ,
    last_error_at       TIMESTAMPTZ,
    firmware_version    VARCHAR(50),
    notes               TEXT,
    is_active           BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  FIX 1: hardware_telemetry
--  Problem: BIGSERIAL PRIMARY KEY alone is invalid on a partitioned table
--           because the partition key (received_at) must be part of the PK.
--  Fix:     Use a composite PRIMARY KEY (id, received_at).
--           id is a BIGINT generated via a shared sequence so it stays unique
--           across all partitions while satisfying the partition-key rule.
-- ============================================================

CREATE SEQUENCE hardware_telemetry_id_seq;

CREATE TABLE hardware_telemetry (
    id              BIGINT NOT NULL DEFAULT nextval('hardware_telemetry_id_seq'),
    device_id       UUID NOT NULL REFERENCES hardware_devices(id),
    station_id      UUID NOT NULL REFERENCES stations(id),
    topic           VARCHAR(255),
    payload         JSONB NOT NULL,
    received_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, received_at)          -- partition key must be in PK
) PARTITION BY RANGE (received_at);

CREATE TABLE hardware_telemetry_2025_01 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE hardware_telemetry_2025_02 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE hardware_telemetry_2025_03 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE hardware_telemetry_2025_04 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE hardware_telemetry_2025_05 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE hardware_telemetry_2025_06 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE hardware_telemetry_2025_07 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE hardware_telemetry_2025_08 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE hardware_telemetry_2025_09 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE hardware_telemetry_2025_10 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE hardware_telemetry_2025_11 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE hardware_telemetry_2025_12 PARTITION OF hardware_telemetry FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE hardware_telemetry_2026_01 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE hardware_telemetry_2026_02 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE hardware_telemetry_2026_03 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE hardware_telemetry_2026_04 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE hardware_telemetry_2026_05 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE hardware_telemetry_2026_06 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE hardware_telemetry_2026_07 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE hardware_telemetry_2026_08 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE hardware_telemetry_2026_09 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE hardware_telemetry_2026_10 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE hardware_telemetry_2026_11 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE hardware_telemetry_2026_12 PARTITION OF hardware_telemetry FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE TABLE hardware_commands (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    device_id       UUID NOT NULL REFERENCES hardware_devices(id),
    station_id      UUID NOT NULL REFERENCES stations(id),
    command_type    VARCHAR(100) NOT NULL,
    payload         JSONB NOT NULL,
    sent_by         UUID REFERENCES users(id),
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ack_at          TIMESTAMPTZ,
    ack_payload     JSONB,
    status          VARCHAR(20) DEFAULT 'pending'
);

-- ============================================================
--  SECTION 5: PARTS MASTER & INVENTORY
-- ============================================================

CREATE TABLE parts_master (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    part_number         VARCHAR(100) UNIQUE NOT NULL,
    part_name           VARCHAR(255) NOT NULL,
    description         TEXT,
    category            VARCHAR(100),
    sub_category        VARCHAR(100),
    unit_of_measure     VARCHAR(20) DEFAULT 'pcs',
    nominal_weight_g    NUMERIC(10, 3),
    weight_tolerance_pct NUMERIC(5, 2) DEFAULT 5.0,
    rfid_tag_default    VARCHAR(100),
    barcode             VARCHAR(200),
    image_url           TEXT,
    cad_reference       VARCHAR(100),
    hazardous           BOOLEAN DEFAULT FALSE,
    is_active           BOOLEAN DEFAULT TRUE,
    metadata            JSONB,
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE part_variants (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    part_id         UUID NOT NULL REFERENCES parts_master(id),
    variant_code    VARCHAR(100) NOT NULL,
    variant_name    VARCHAR(255),
    attributes      JSONB,
    nominal_weight_g NUMERIC(10, 3),
    rfid_tag        VARCHAR(100),
    barcode         VARCHAR(200),
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (part_id, variant_code)
);

-- ============================================================
--  SECTION 6: TROLLEY / PALLET / SLOT HIERARCHY
-- ============================================================

CREATE TABLE trolleys (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_id      UUID REFERENCES stations(id),
    code            VARCHAR(100) UNIQUE NOT NULL,
    name            VARCHAR(255),
    rfid_tag        VARCHAR(100) UNIQUE,
    barcode         VARCHAR(200),
    description     TEXT,
    is_mobile       BOOLEAN DEFAULT TRUE,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pallets (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trolley_id      UUID NOT NULL REFERENCES trolleys(id),
    pallet_code     VARCHAR(100) NOT NULL,
    label           VARCHAR(255),
    position        INTEGER NOT NULL,
    rfid_tag        VARCHAR(100),
    led_device_id   UUID REFERENCES hardware_devices(id),
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (trolley_id, position)
);

CREATE TABLE pallet_slots (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pallet_id       UUID NOT NULL REFERENCES pallets(id),
    slot_code       VARCHAR(100) NOT NULL,
    slot_label      VARCHAR(100),
    slot_position   INTEGER NOT NULL,
    load_sensor_id  UUID REFERENCES hardware_devices(id),
    led_device_id   UUID REFERENCES hardware_devices(id),
    ir_sensor_id    UUID REFERENCES hardware_devices(id),
    capacity        INTEGER DEFAULT 1,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (pallet_id, slot_position)
);

CREATE TABLE slot_part_mappings (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slot_id         UUID NOT NULL REFERENCES pallet_slots(id),
    part_id         UUID NOT NULL REFERENCES parts_master(id),
    variant_id      UUID REFERENCES part_variants(id),
    quantity        INTEGER NOT NULL DEFAULT 1,
    rfid_expected   VARCHAR(100),
    valid_from      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until     TIMESTAMPTZ,
    mapped_by       UUID REFERENCES users(id),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  SECTION 7: PRODUCT & BOM
-- ============================================================

CREATE TABLE products (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_number  VARCHAR(100) UNIQUE NOT NULL,
    product_name    VARCHAR(255) NOT NULL,
    description     TEXT,
    category        VARCHAR(100),
    image_url       TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE product_variants (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id      UUID NOT NULL REFERENCES products(id),
    variant_code    VARCHAR(100) NOT NULL,
    variant_name    VARCHAR(255),
    description     TEXT,
    attributes      JSONB,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (product_id, variant_code)
);

CREATE TABLE bom_headers (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id      UUID NOT NULL REFERENCES products(id),
    variant_id      UUID REFERENCES product_variants(id),
    bom_code        VARCHAR(100) UNIQUE NOT NULL,
    version         VARCHAR(20) NOT NULL DEFAULT '1.0',
    description     TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    effective_from  DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_until DATE,
    approved_by     UUID REFERENCES users(id),
    approved_at     TIMESTAMPTZ,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bom_line_items (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bom_id          UUID NOT NULL REFERENCES bom_headers(id),
    sequence_no     INTEGER NOT NULL,
    part_id         UUID NOT NULL REFERENCES parts_master(id),
    variant_id      UUID REFERENCES part_variants(id),
    quantity        NUMERIC(10, 3) NOT NULL DEFAULT 1,
    is_critical     BOOLEAN DEFAULT FALSE,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (bom_id, sequence_no)
);

-- ============================================================
--  SECTION 8: ASSEMBLY SEQUENCES
-- ============================================================

CREATE TABLE assembly_sequences (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bom_id          UUID NOT NULL REFERENCES bom_headers(id),
    station_id      UUID NOT NULL REFERENCES stations(id),
    sequence_name   VARCHAR(255) NOT NULL,
    version         VARCHAR(20) NOT NULL DEFAULT '1.0',
    total_steps     INTEGER NOT NULL DEFAULT 0,
    estimated_cycle_time_sec INTEGER,
    is_active       BOOLEAN DEFAULT TRUE,
    created_by      UUID REFERENCES users(id),
    approved_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE assembly_steps (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sequence_id         UUID NOT NULL REFERENCES assembly_sequences(id),
    step_no             INTEGER NOT NULL,
    step_name           VARCHAR(255),
    instruction_text    TEXT NOT NULL,
    instruction_image   TEXT,
    instruction_video   TEXT,
    part_id             UUID NOT NULL REFERENCES parts_master(id),
    variant_id          UUID REFERENCES part_variants(id),
    bom_line_id         UUID REFERENCES bom_line_items(id),
    slot_id             UUID REFERENCES pallet_slots(id),
    expected_quantity   INTEGER NOT NULL DEFAULT 1,
    expected_weight_g   NUMERIC(10, 3),
    weight_tolerance_pct NUMERIC(5, 2) DEFAULT 5.0,
    expected_rfid       VARCHAR(100),
    led_color           led_color DEFAULT 'green',
    led_blink_pattern   VARCHAR(50) DEFAULT 'solid',
    display_text        TEXT,
    voice_prompt        TEXT,
    timeout_seconds     INTEGER DEFAULT 60,
    is_critical         BOOLEAN DEFAULT FALSE,
    allow_override      BOOLEAN DEFAULT TRUE,
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (sequence_id, step_no)
);

-- ============================================================
--  SECTION 9: WORK ORDERS
-- ============================================================

CREATE TABLE work_orders (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wo_number           VARCHAR(100) UNIQUE NOT NULL,
    product_id          UUID NOT NULL REFERENCES products(id),
    variant_id          UUID REFERENCES product_variants(id),
    bom_id              UUID NOT NULL REFERENCES bom_headers(id),
    sequence_id         UUID NOT NULL REFERENCES assembly_sequences(id),
    station_id          UUID NOT NULL REFERENCES stations(id),
    trolley_id          UUID REFERENCES trolleys(id),
    status              work_order_status NOT NULL DEFAULT 'draft',
    priority            INTEGER DEFAULT 5,
    target_quantity     INTEGER NOT NULL DEFAULT 1,
    completed_quantity  INTEGER DEFAULT 0,
    rejected_quantity   INTEGER DEFAULT 0,
    shift               shift_type,
    scheduled_start     TIMESTAMPTZ,
    scheduled_end       TIMESTAMPTZ,
    actual_start        TIMESTAMPTZ,
    actual_end          TIMESTAMPTZ,
    notes               TEXT,
    created_by          UUID NOT NULL REFERENCES users(id),
    released_by         UUID REFERENCES users(id),
    released_at         TIMESTAMPTZ,
    closed_by           UUID REFERENCES users(id),
    closed_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE work_order_operator_assignments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wo_id           UUID NOT NULL REFERENCES work_orders(id),
    operator_id     UUID NOT NULL REFERENCES users(id),
    assigned_by     UUID REFERENCES users(id),
    assigned_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    unassigned_at   TIMESTAMPTZ,
    is_primary      BOOLEAN DEFAULT TRUE
);

-- ============================================================
--  SECTION 10: PICK SESSIONS
-- ============================================================

CREATE TABLE pick_sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wo_id           UUID NOT NULL REFERENCES work_orders(id),
    operator_id     UUID NOT NULL REFERENCES users(id),
    station_id      UUID NOT NULL REFERENCES stations(id),
    sequence_id     UUID NOT NULL REFERENCES assembly_sequences(id),
    unit_serial_no  VARCHAR(100),
    shift           shift_type,
    started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ,
    total_steps     INTEGER,
    completed_steps INTEGER DEFAULT 0,
    failed_steps    INTEGER DEFAULT 0,
    overridden_steps INTEGER DEFAULT 0,
    is_complete     BOOLEAN DEFAULT FALSE,
    notes           TEXT
);

-- ============================================================
--  FIX 2: pick_events
--  Problem: UUID PRIMARY KEY alone is invalid on a partitioned table
--           because the partition key (created_at) must be in the PK.
--  Fix:     Composite PRIMARY KEY (id, created_at).
--           id retains uuid_generate_v4() so it is globally unique;
--           created_at is added to satisfy the partition constraint.
--  Note:    Any FK that references pick_events.id must be changed to
--           a plain column (no FK) or reference the composite key.
--           Since error_logs and override_requests reference pick_event_id
--           as a nullable informational column (not a strict FK in the
--           original schema either), we keep them as plain UUID columns.
-- ============================================================

CREATE TABLE pick_events (
    id                  UUID NOT NULL DEFAULT uuid_generate_v4(),
    session_id          UUID NOT NULL REFERENCES pick_sessions(id),
    wo_id               UUID NOT NULL REFERENCES work_orders(id),
    step_id             UUID NOT NULL REFERENCES assembly_steps(id),
    step_no             INTEGER NOT NULL,
    operator_id         UUID NOT NULL REFERENCES users(id),
    station_id          UUID NOT NULL REFERENCES stations(id),
    part_id             UUID NOT NULL REFERENCES parts_master(id),
    variant_id          UUID REFERENCES part_variants(id),
    slot_id             UUID REFERENCES pallet_slots(id),
    -- Sensor readings
    expected_weight_g   NUMERIC(10, 3),
    actual_weight_g     NUMERIC(10, 3),
    weight_delta_g      NUMERIC(10, 3),
    weight_pass         BOOLEAN,
    rfid_expected       VARCHAR(100),
    rfid_scanned        VARCHAR(100),
    rfid_match          BOOLEAN,
    barcode_scanned     VARCHAR(200),
    barcode_match       BOOLEAN,
    ir_triggered        BOOLEAN,
    camera_result       VARCHAR(50),
    camera_confidence   NUMERIC(5, 2),
    camera_snapshot_url TEXT,
    -- Verification summary
    verification_method verification_method,
    pick_result         pick_result NOT NULL,
    -- Override fields
    override_reason     override_reason,
    override_notes      TEXT,
    overridden_by       UUID REFERENCES users(id),
    overridden_at       TIMESTAMPTZ,
    -- Timing
    instruction_shown_at TIMESTAMPTZ,
    pick_started_at     TIMESTAMPTZ,
    pick_confirmed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    response_time_ms    INTEGER,
    -- Metadata
    hardware_snapshot   JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)           -- partition key must be in PK
) PARTITION BY RANGE (created_at);

CREATE TABLE pick_events_2025_01 PARTITION OF pick_events FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE pick_events_2025_02 PARTITION OF pick_events FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE pick_events_2025_03 PARTITION OF pick_events FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE pick_events_2025_04 PARTITION OF pick_events FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE pick_events_2025_05 PARTITION OF pick_events FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE pick_events_2025_06 PARTITION OF pick_events FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE pick_events_2025_07 PARTITION OF pick_events FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE pick_events_2025_08 PARTITION OF pick_events FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE pick_events_2025_09 PARTITION OF pick_events FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE pick_events_2025_10 PARTITION OF pick_events FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE pick_events_2025_11 PARTITION OF pick_events FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE pick_events_2025_12 PARTITION OF pick_events FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE pick_events_2026_01 PARTITION OF pick_events FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE pick_events_2026_02 PARTITION OF pick_events FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE pick_events_2026_03 PARTITION OF pick_events FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE pick_events_2026_04 PARTITION OF pick_events FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE pick_events_2026_05 PARTITION OF pick_events FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE pick_events_2026_06 PARTITION OF pick_events FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE pick_events_2026_07 PARTITION OF pick_events FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE pick_events_2026_08 PARTITION OF pick_events FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE pick_events_2026_09 PARTITION OF pick_events FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE pick_events_2026_10 PARTITION OF pick_events FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE pick_events_2026_11 PARTITION OF pick_events FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE pick_events_2026_12 PARTITION OF pick_events FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- ============================================================
--  SECTION 11: ERROR LOGS
--  Note: pick_event_id is kept as a plain UUID (no FK) because
--        pick_events now has a composite PK and cross-partition
--        FK references are not supported in PostgreSQL.
--        Use a JOIN on (pick_event_id, known date range) if needed.
-- ============================================================

CREATE TABLE error_logs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pick_event_id   UUID,                                    -- informational; no FK (partitioned table)
    session_id      UUID REFERENCES pick_sessions(id),
    wo_id           UUID REFERENCES work_orders(id),
    station_id      UUID NOT NULL REFERENCES stations(id),
    operator_id     UUID REFERENCES users(id),
    device_id       UUID REFERENCES hardware_devices(id),
    alert_type      alert_type NOT NULL,
    source          error_source NOT NULL,
    severity        error_severity NOT NULL DEFAULT 'warning',
    status          error_status NOT NULL DEFAULT 'open',
    message         TEXT NOT NULL,
    details         JSONB,
    buzzer_triggered BOOLEAN DEFAULT FALSE,
    display_shown   BOOLEAN DEFAULT FALSE,
    led_flashed     BOOLEAN DEFAULT FALSE,
    acknowledged_by UUID REFERENCES users(id),
    acknowledged_at TIMESTAMPTZ,
    resolved_by     UUID REFERENCES users(id),
    resolved_at     TIMESTAMPTZ,
    resolution_notes TEXT,
    escalated_to    UUID REFERENCES users(id),
    escalated_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  SECTION 12: OVERRIDES
--  Note: pick_event_id is kept as a plain UUID (no FK) — same reason
--        as error_logs above.
-- ============================================================

CREATE TABLE override_requests (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pick_event_id   UUID,                                    -- informational; no FK (partitioned table)
    session_id      UUID NOT NULL REFERENCES pick_sessions(id),
    wo_id           UUID NOT NULL REFERENCES work_orders(id),
    step_id         UUID NOT NULL REFERENCES assembly_steps(id),
    requested_by    UUID NOT NULL REFERENCES users(id),
    reason          override_reason NOT NULL,
    notes           TEXT,
    status          VARCHAR(20) DEFAULT 'pending',
    reviewed_by     UUID REFERENCES users(id),
    reviewed_at     TIMESTAMPTZ,
    review_notes    TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  SECTION 13: SHIFT REPORTS & KPIs
-- ============================================================

CREATE TABLE shift_reports (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_id          UUID NOT NULL REFERENCES stations(id),
    supervisor_id       UUID REFERENCES users(id),
    shift               shift_type NOT NULL,
    report_date         DATE NOT NULL,
    shift_start         TIMESTAMPTZ NOT NULL,
    shift_end           TIMESTAMPTZ,
    total_work_orders   INTEGER DEFAULT 0,
    completed_work_orders INTEGER DEFAULT 0,
    total_picks         INTEGER DEFAULT 0,
    passed_picks        INTEGER DEFAULT 0,
    failed_picks        INTEGER DEFAULT 0,
    overridden_picks    INTEGER DEFAULT 0,
    total_errors        INTEGER DEFAULT 0,
    critical_errors     INTEGER DEFAULT 0,
    avg_pick_time_ms    INTEGER,
    oee_score           NUMERIC(5, 2),
    quality_rate        NUMERIC(5, 2),
    notes               TEXT,
    submitted_by        UUID REFERENCES users(id),
    submitted_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (station_id, shift, report_date)
);

CREATE TABLE kpi_snapshots (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_id      UUID REFERENCES stations(id),
    line_id         UUID REFERENCES production_lines(id),
    plant_id        UUID REFERENCES plants(id),
    snapshot_type   VARCHAR(20) NOT NULL,
    period_start    TIMESTAMPTZ NOT NULL,
    period_end      TIMESTAMPTZ NOT NULL,
    metrics         JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  FIX 3: audit_logs
--  Problem: BIGSERIAL PRIMARY KEY alone is invalid on a partitioned table.
--  Fix:     Composite PRIMARY KEY (id, created_at).
--           id uses a dedicated sequence to stay globally unique.
-- ============================================================

CREATE SEQUENCE audit_logs_id_seq;

CREATE TABLE audit_logs (
    id              BIGINT NOT NULL DEFAULT nextval('audit_logs_id_seq'),
    user_id         UUID REFERENCES users(id),
    action          audit_action NOT NULL,
    entity_type     VARCHAR(100),
    entity_id       UUID,
    old_values      JSONB,
    new_values      JSONB,
    ip_address      INET,
    user_agent      TEXT,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)           -- partition key must be in PK
) PARTITION BY RANGE (created_at);

CREATE TABLE audit_logs_2025_01 PARTITION OF audit_logs FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE audit_logs_2025_02 PARTITION OF audit_logs FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE audit_logs_2025_03 PARTITION OF audit_logs FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE audit_logs_2025_04 PARTITION OF audit_logs FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE audit_logs_2025_05 PARTITION OF audit_logs FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE audit_logs_2025_06 PARTITION OF audit_logs FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE audit_logs_2025_07 PARTITION OF audit_logs FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE audit_logs_2025_08 PARTITION OF audit_logs FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE audit_logs_2025_09 PARTITION OF audit_logs FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE audit_logs_2025_10 PARTITION OF audit_logs FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE audit_logs_2025_11 PARTITION OF audit_logs FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE audit_logs_2025_12 PARTITION OF audit_logs FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE audit_logs_2026_01 PARTITION OF audit_logs FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE audit_logs_2026_02 PARTITION OF audit_logs FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE audit_logs_2026_03 PARTITION OF audit_logs FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE audit_logs_2026_04 PARTITION OF audit_logs FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE audit_logs_2026_05 PARTITION OF audit_logs FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE audit_logs_2026_06 PARTITION OF audit_logs FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE audit_logs_2026_07 PARTITION OF audit_logs FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE audit_logs_2026_08 PARTITION OF audit_logs FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE audit_logs_2026_09 PARTITION OF audit_logs FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE audit_logs_2026_10 PARTITION OF audit_logs FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE audit_logs_2026_11 PARTITION OF audit_logs FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE audit_logs_2026_12 PARTITION OF audit_logs FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- ============================================================
--  SECTION 15: NOTIFICATIONS & ALERTS
-- ============================================================

CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipient_id    UUID NOT NULL REFERENCES users(id),
    title           VARCHAR(255) NOT NULL,
    message         TEXT NOT NULL,
    type            VARCHAR(50),
    entity_type     VARCHAR(100),
    entity_id       UUID,
    is_read         BOOLEAN DEFAULT FALSE,
    read_at         TIMESTAMPTZ,
    sent_via        VARCHAR(50) DEFAULT 'in_app',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE alert_rules (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    alert_type      alert_type,
    severity_threshold error_severity,
    conditions      JSONB NOT NULL,
    notify_roles    user_role[],
    notify_users    UUID[],
    cooldown_seconds INTEGER DEFAULT 60,
    is_active       BOOLEAN DEFAULT TRUE,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  SECTION 16: CONFIGURATION & SYSTEM SETTINGS
-- ============================================================

CREATE TABLE system_settings (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key             VARCHAR(200) UNIQUE NOT NULL,
    value           TEXT,
    data_type       VARCHAR(20) DEFAULT 'string',
    description     TEXT,
    is_sensitive    BOOLEAN DEFAULT FALSE,
    updated_by      UUID REFERENCES users(id),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE hardware_thresholds (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    device_id       UUID REFERENCES hardware_devices(id),
    station_id      UUID REFERENCES stations(id),
    threshold_name  VARCHAR(100) NOT NULL,
    min_value       NUMERIC(12, 4),
    max_value       NUMERIC(12, 4),
    unit            VARCHAR(20),
    action_on_breach VARCHAR(100),
    is_active       BOOLEAN DEFAULT TRUE,
    updated_by      UUID REFERENCES users(id),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE led_rules (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(100) NOT NULL,
    trigger_event   VARCHAR(100) NOT NULL,
    led_color       led_color NOT NULL,
    blink_pattern   VARCHAR(50) DEFAULT 'solid',
    duration_ms     INTEGER,
    priority        INTEGER DEFAULT 5,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE voice_prompts (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trigger_event   VARCHAR(100) NOT NULL,
    language        VARCHAR(10) DEFAULT 'en',
    text_template   TEXT NOT NULL,
    audio_url       TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  SECTION 17: INDEXES
-- ============================================================

-- Users
CREATE INDEX idx_users_role        ON users(role) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_employee_id ON users(employee_id);
CREATE INDEX idx_users_rfid        ON users(rfid_tag) WHERE rfid_tag IS NOT NULL;

-- Stations
CREATE INDEX idx_stations_line   ON stations(line_id);
CREATE INDEX idx_stations_status ON stations(status);

-- Work Orders
CREATE INDEX idx_wo_status    ON work_orders(status);
CREATE INDEX idx_wo_station   ON work_orders(station_id);
CREATE INDEX idx_wo_number    ON work_orders(wo_number);
CREATE INDEX idx_wo_scheduled ON work_orders(scheduled_start, scheduled_end);

-- Pick Events (composite PK includes created_at, so these partial indexes work fine)
CREATE INDEX idx_pick_events_session  ON pick_events(session_id);
CREATE INDEX idx_pick_events_wo       ON pick_events(wo_id);
CREATE INDEX idx_pick_events_operator ON pick_events(operator_id);
CREATE INDEX idx_pick_events_station  ON pick_events(station_id);
CREATE INDEX idx_pick_events_result   ON pick_events(pick_result);
CREATE INDEX idx_pick_events_created  ON pick_events(created_at DESC);

-- Error Logs
CREATE INDEX idx_error_logs_station  ON error_logs(station_id);
CREATE INDEX idx_error_logs_status   ON error_logs(status);
CREATE INDEX idx_error_logs_severity ON error_logs(severity);
CREATE INDEX idx_error_logs_created  ON error_logs(created_at DESC);

-- Pick Sessions
CREATE INDEX idx_pick_sessions_wo       ON pick_sessions(wo_id);
CREATE INDEX idx_pick_sessions_operator ON pick_sessions(operator_id);

-- Hardware
CREATE INDEX idx_hardware_station  ON hardware_devices(station_id);
CREATE INDEX idx_hardware_type     ON hardware_devices(device_type);
CREATE INDEX idx_telemetry_device  ON hardware_telemetry(device_id);

-- Audit
CREATE INDEX idx_audit_user    ON audit_logs(user_id);
CREATE INDEX idx_audit_entity  ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ============================================================
--  SECTION 18: VIEWS
-- ============================================================

-- Live station overview for supervisor dashboard
CREATE VIEW v_station_live_status AS
SELECT
    s.id                                                          AS station_id,
    s.code                                                        AS station_code,
    s.name                                                        AS station_name,
    s.status                                                      AS station_status,
    wo.id                                                         AS active_wo_id,
    wo.wo_number,
    ps.id                                                         AS session_id,
    u.full_name                                                   AS operator_name,
    ps.completed_steps,
    ps.total_steps,
    ROUND((ps.completed_steps::NUMERIC / NULLIF(ps.total_steps, 0)) * 100, 1) AS progress_pct,
    ps.failed_steps,
    ps.overridden_steps,
    ps.started_at                                                 AS session_started_at
FROM stations s
LEFT JOIN work_orders   wo ON wo.station_id = s.id AND wo.status = 'in_progress'
LEFT JOIN pick_sessions ps ON ps.wo_id = wo.id    AND ps.is_complete = FALSE
LEFT JOIN users          u ON u.id = ps.operator_id
WHERE s.is_active = TRUE;

-- Traceability view per pick event
CREATE VIEW v_pick_traceability AS
SELECT
    pe.id                  AS event_id,
    pe.created_at          AS pick_time,
    wo.wo_number,
    ps_unit.unit_serial_no,
    s.code                 AS station_code,
    u.employee_id          AS operator_emp_id,
    u.full_name            AS operator_name,
    p.part_number,
    p.part_name,
    ast.step_no,
    pe.pick_result,
    pe.verification_method,
    pe.actual_weight_g,
    pe.expected_weight_g,
    pe.rfid_match,
    pe.camera_result,
    pe.override_reason,
    pe.response_time_ms
FROM pick_events    pe
JOIN pick_sessions  ps_unit ON ps_unit.id = pe.session_id
JOIN work_orders    wo      ON wo.id      = pe.wo_id
JOIN stations       s       ON s.id       = pe.station_id
JOIN users          u       ON u.id       = pe.operator_id
JOIN parts_master   p       ON p.id       = pe.part_id
JOIN assembly_steps ast     ON ast.id     = pe.step_id;

-- ============================================================
--  SECTION 19: SEED — SYSTEM DEFAULTS
-- ============================================================

INSERT INTO system_settings (key, value, data_type, description) VALUES
    ('app.name',                 'Caterpillar Smart Pick MES', 'string', 'Application display name'),
    ('app.version',              '1.0.0',  'string', 'Current app version'),
    ('pick.default_timeout_sec', '60',     'number', 'Default pick timeout in seconds'),
    ('pick.weight_tolerance_pct','5.0',    'number', 'Default weight tolerance %'),
    ('session.jwt_expiry_hours', '8',      'number', 'JWT token expiry in hours'),
    ('alert.buzzer_duration_ms', '1500',   'number', 'Buzzer alert duration in ms'),
    ('shift.morning_start',      '06:00',  'string', 'Morning shift start time'),
    ('shift.afternoon_start',    '14:00',  'string', 'Afternoon shift start time'),
    ('shift.night_start',        '22:00',  'string', 'Night shift start time');

INSERT INTO led_rules (name, trigger_event, led_color, blink_pattern, duration_ms, priority) VALUES
    ('Idle State',              'idle',            'off',    'solid', NULL, 1),
    ('Pick Instruction Active', 'pick_start',      'green',  'solid', NULL, 5),
    ('Pick Confirmed Pass',     'pick_pass',       'blue',   'pulse', 2000, 7),
    ('Wrong Part Picked',       'pick_fail',       'red',    'fast',  NULL, 10),
    ('Override Active',         'override_active', 'yellow', 'slow',  NULL, 8),
    ('Maintenance Mode',        'maintenance',     'white',  'slow',  NULL, 3);

-- ============================================================
--  END OF SCHEMA
-- ============================================================