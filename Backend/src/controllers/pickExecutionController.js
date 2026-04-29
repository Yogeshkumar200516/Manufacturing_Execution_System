const db = require('../config/config');

const verificationMethods = ['weight', 'rfid', 'barcode', 'camera', 'ir', 'manual', 'combined'];
const pickResults = ['pass', 'fail', 'override', 'skipped', 'timeout'];

const getPickExecutionData = async (req, res) => {
  try {
    const userId = req.user?.id;

    const [sessionResult, availableResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT ps.id, ps.wo_id, ps.operator_id, ps.station_id, ps.sequence_id, ps.unit_serial_no, ps.shift,
                ps.started_at, ps.completed_at, ps.total_steps, ps.completed_steps, ps.failed_steps, ps.overridden_steps,
                ps.is_complete, ps.notes,
                wo.wo_number, wo.status AS wo_status, wo.target_quantity, wo.completed_quantity,
                st.name AS station_name, st.code AS station_code,
                p.product_name, p.product_number,
                seq.sequence_name,
                COALESCE(step_counts.total_steps, 0) AS resolved_total_steps
         FROM pick_sessions ps
         JOIN work_orders wo ON wo.id = ps.wo_id
         JOIN stations st ON st.id = ps.station_id
         JOIN products p ON p.id = wo.product_id
         JOIN assembly_sequences seq ON seq.id = ps.sequence_id
         LEFT JOIN LATERAL (
           SELECT COUNT(*) AS total_steps
           FROM assembly_steps ast
           WHERE ast.sequence_id = ps.sequence_id
         ) step_counts ON TRUE
         WHERE ps.operator_id = $1
         ORDER BY ps.is_complete ASC, ps.started_at DESC`,
        [userId]
      ),
      db.query(
        `WITH direct_assignments AS (
           SELECT
             wo.id,
             wo.wo_number,
             wo.station_id,
             wo.sequence_id,
             wo.shift,
             wo.status,
             st.name AS station_name,
             st.code AS station_code,
             p.product_name,
             p.product_number,
             seq.sequence_name,
             assignment.is_primary,
             'direct_assignment' AS assignment_source,
             1 AS source_priority
           FROM work_orders wo
           JOIN work_order_operator_assignments assignment ON assignment.wo_id = wo.id
           JOIN stations st ON st.id = wo.station_id
           JOIN products p ON p.id = wo.product_id
           JOIN assembly_sequences seq ON seq.id = wo.sequence_id
           WHERE assignment.operator_id = $1
             AND assignment.unassigned_at IS NULL
             AND wo.status IN ('draft', 'released', 'in_progress', 'paused')
         ),
         shift_plan_assignments AS (
           SELECT
             wo.id,
             wo.wo_number,
             wo.station_id,
             wo.sequence_id,
             wo.shift,
             wo.status,
             st.name AS station_name,
             st.code AS station_code,
             p.product_name,
             p.product_number,
             seq.sequence_name,
             FALSE AS is_primary,
             'shift_plan' AS assignment_source,
             2 AS source_priority
           FROM user_shift_assignments usa
           JOIN work_orders wo
             ON wo.station_id = usa.station_id
            AND wo.status IN ('draft', 'released', 'in_progress', 'paused')
            AND (
              wo.shift = usa.shift
              OR wo.shift IS NULL
              OR usa.shift = 'general'
            )
           JOIN stations st ON st.id = wo.station_id
           JOIN products p ON p.id = wo.product_id
           JOIN assembly_sequences seq ON seq.id = wo.sequence_id
           WHERE usa.user_id = $1
             AND usa.shift_date = CURRENT_DATE
             AND usa.station_id IS NOT NULL
         ),
         combined_assignments AS (
           SELECT * FROM direct_assignments
           UNION ALL
           SELECT * FROM shift_plan_assignments
         )
         SELECT DISTINCT ON (id)
                id, wo_number, station_id, sequence_id, shift, status,
                station_name, station_code, product_name, product_number,
                sequence_name, is_primary, assignment_source
         FROM combined_assignments
         ORDER BY id, source_priority ASC, is_primary DESC, wo_number ASC`,
        [userId]
      ),
      db.query(
        `SELECT
            COUNT(*) FILTER (WHERE operator_id = $1 AND is_complete = FALSE) AS active_sessions,
            COUNT(*) FILTER (WHERE operator_id = $1 AND is_complete = TRUE) AS completed_sessions,
            COALESCE(SUM(completed_steps) FILTER (WHERE operator_id = $1), 0) AS completed_steps,
            COALESCE(SUM(overridden_steps) FILTER (WHERE operator_id = $1), 0) AS override_count
         FROM pick_sessions`,
        [userId]
      ),
    ]);

    const sessions = [];

    for (const session of sessionResult.rows) {
      const [stepsResult, eventsResult, overrideResult] = await Promise.all([
        db.query(
          `SELECT ast.id, ast.step_no, ast.step_name, ast.instruction_text, ast.instruction_image, ast.part_id, ast.variant_id,
                  ast.slot_id, ast.expected_quantity, ast.expected_weight_g, ast.weight_tolerance_pct, ast.expected_rfid,
                  ast.led_color, ast.led_blink_pattern, ast.display_text, ast.voice_prompt, ast.timeout_seconds,
                  ast.is_critical, ast.allow_override, ast.notes,
                  pm.part_number, pm.part_name, pv.variant_code, pv.variant_name,
                  pslot.slot_code, pslot.slot_label, p.pallet_code, t.code AS trolley_code
           FROM assembly_steps ast
           JOIN parts_master pm ON pm.id = ast.part_id
           LEFT JOIN part_variants pv ON pv.id = ast.variant_id
           LEFT JOIN pallet_slots pslot ON pslot.id = ast.slot_id
           LEFT JOIN pallets p ON p.id = pslot.pallet_id
           LEFT JOIN trolleys t ON t.id = p.trolley_id
           WHERE ast.sequence_id = $1
           ORDER BY ast.step_no ASC`,
          [session.sequence_id]
        ),
        db.query(
          `SELECT id, session_id, step_id, step_no, pick_result, verification_method, actual_weight_g, weight_pass,
                  rfid_scanned, rfid_match, barcode_scanned, barcode_match, ir_triggered, override_reason,
                  override_notes, overridden_at, pick_confirmed_at
           FROM pick_events
           WHERE session_id = $1
           ORDER BY step_no ASC, created_at DESC`,
          [session.id]
        ),
        db.query(
          `SELECT id, step_id, reason, notes, status, reviewed_by, reviewed_at, review_notes, created_at
           FROM override_requests
           WHERE session_id = $1
           ORDER BY created_at DESC`,
          [session.id]
        ),
      ]);

      const latestEventsByStep = eventsResult.rows.reduce((acc, event) => {
        if (!acc[event.step_id]) acc[event.step_id] = event;
        return acc;
      }, {});

      const latestOverrideByStep = overrideResult.rows.reduce((acc, requestItem) => {
        if (!acc[requestItem.step_id]) acc[requestItem.step_id] = requestItem;
        return acc;
      }, {});

      const steps = stepsResult.rows.map((step) => ({
        ...step,
        latest_event: latestEventsByStep[step.id] || null,
        override_request: latestOverrideByStep[step.id] || null,
      }));

      const currentStep =
        steps.find((step) => !step.latest_event || ['fail', 'timeout'].includes(step.latest_event.pick_result)) ||
        steps[steps.length - 1] ||
        null;

      sessions.push({
        ...session,
        total_steps: Number(session.total_steps || session.resolved_total_steps || 0),
        steps,
        current_step: currentStep,
      });
    }

    res.json({
      success: true,
      data: {
        summary: summaryResult.rows[0],
        available_work_orders: availableResult.rows,
        sessions,
        verification_methods: verificationMethods,
        pick_results: pickResults,
      },
    });
  } catch (error) {
    console.error('Get pick execution data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load pick execution data' });
  }
};

const startPickSession = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { wo_id, unit_serial_no, notes } = req.body;

    if (!wo_id) {
      return res.status(400).json({ success: false, message: 'Work order is required to start a pick session' });
    }

    await client.query('BEGIN');

    const workOrderResult = await client.query(
      `SELECT wo.*, seq.total_steps
       FROM work_orders wo
       JOIN assembly_sequences seq ON seq.id = wo.sequence_id
       WHERE wo.id = $1`,
      [wo_id]
    );

    if (!workOrderResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Work order not found' });
    }

    const workOrder = workOrderResult.rows[0];

    const sessionResult = await client.query(
      `INSERT INTO pick_sessions
        (wo_id, operator_id, station_id, sequence_id, unit_serial_no, shift, total_steps, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        wo_id,
        req.user?.id || null,
        workOrder.station_id,
        workOrder.sequence_id,
        unit_serial_no?.trim() || null,
        workOrder.shift || null,
        workOrder.total_steps || 0,
        notes?.trim() || null,
      ]
    );

    await client.query(
      `UPDATE work_orders
       SET status = 'in_progress',
           actual_start = COALESCE(actual_start, NOW()),
           updated_at = NOW()
       WHERE id = $1`,
      [wo_id]
    );

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: sessionResult.rows[0], message: 'Pick session started successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Start pick session error:', error);
    res.status(500).json({ success: false, message: 'Failed to start pick session' });
  } finally {
    client.release();
  }
};

const recordPickEvent = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { session_id } = req.params;
    const {
      step_id,
      actual_weight_g,
      rfid_scanned,
      barcode_scanned,
      ir_triggered,
      camera_result,
      camera_confidence,
      camera_snapshot_url,
      verification_method = 'combined',
      pick_result = 'pass',
      override_reason,
      override_notes,
      notes,
    } = req.body;

    if (!step_id) {
      return res.status(400).json({ success: false, message: 'Step is required to record a pick event' });
    }

    await client.query('BEGIN');

    const sessionResult = await client.query('SELECT * FROM pick_sessions WHERE id = $1', [session_id]);
    if (!sessionResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Pick session not found' });
    }

    const session = sessionResult.rows[0];

    const stepResult = await client.query(
      `SELECT ast.*, pm.metadata
       FROM assembly_steps ast
       JOIN parts_master pm ON pm.id = ast.part_id
       WHERE ast.id = $1`,
      [step_id]
    );

    if (!stepResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Assembly step not found' });
    }

    const step = stepResult.rows[0];
    const actualWeight = actual_weight_g !== undefined && actual_weight_g !== '' ? Number(actual_weight_g) : null;
    const expectedWeight = step.expected_weight_g !== null ? Number(step.expected_weight_g) : null;
    const tolerancePct = Number(step.weight_tolerance_pct || 0);
    const toleranceWeight = expectedWeight !== null ? (expectedWeight * tolerancePct) / 100 : null;
    const weightDelta = actualWeight !== null && expectedWeight !== null ? actualWeight - expectedWeight : null;
    const weightPass =
      actualWeight !== null && expectedWeight !== null && toleranceWeight !== null
        ? Math.abs(weightDelta) <= toleranceWeight
        : null;
    const rfidMatch = step.expected_rfid ? String(step.expected_rfid).trim() === String(rfid_scanned || '').trim() : null;

    const eventResult = await client.query(
      `INSERT INTO pick_events
        (session_id, wo_id, step_id, step_no, operator_id, station_id, part_id, variant_id, slot_id,
         expected_weight_g, actual_weight_g, weight_delta_g, weight_pass, rfid_expected, rfid_scanned,
         rfid_match, barcode_scanned, barcode_match, ir_triggered, camera_result, camera_confidence, camera_snapshot_url,
         verification_method, pick_result, override_reason, override_notes, overridden_by, overridden_at,
         instruction_shown_at, pick_started_at, pick_confirmed_at, response_time_ms, hardware_snapshot)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9,
         $10, $11, $12, $13, $14, $15,
         $16, $17, $18, $19, $20, $21, $22,
         $23, $24, $25, $26, $27, $28,
         NOW(), NOW(), NOW(), 0, $29::jsonb)
       RETURNING *`,
      [
        session.id,
        session.wo_id,
        step.id,
        step.step_no,
        req.user?.id || null,
        session.station_id,
        step.part_id,
        step.variant_id || null,
        step.slot_id || null,
        step.expected_weight_g || null,
        actualWeight,
        weightDelta,
        weightPass,
        step.expected_rfid || null,
        rfid_scanned || null,
        rfidMatch,
        barcode_scanned || null,
        barcode_scanned ? true : null,
        ir_triggered ?? null,
        camera_result || null,
        camera_confidence || null,
        camera_snapshot_url || null,
        verification_method,
        pick_result,
        override_reason || null,
        override_notes?.trim() || notes?.trim() || null,
        pick_result === 'override' ? req.user?.id || null : null,
        pick_result === 'override' ? new Date() : null,
        JSON.stringify({
          ir_triggered: ir_triggered ?? null,
          camera_result: camera_result || null,
          camera_confidence: camera_confidence || null,
        }),
      ]
    );

    const completedStepCountResult = await client.query(
      `SELECT COUNT(DISTINCT step_id) AS completed_steps
       FROM pick_events
       WHERE session_id = $1 AND pick_result IN ('pass', 'override', 'skipped')`,
      [session.id]
    );

    const failedStepCountResult = await client.query(
      `SELECT COUNT(*) AS failed_steps
       FROM pick_events
       WHERE session_id = $1 AND pick_result IN ('fail', 'timeout')`,
      [session.id]
    );

    const overrideCountResult = await client.query(
      `SELECT COUNT(*) AS override_steps
       FROM pick_events
       WHERE session_id = $1 AND pick_result = 'override'`,
      [session.id]
    );

    const totalSteps = Number(session.total_steps || 0);
    const completedSteps = Number(completedStepCountResult.rows[0].completed_steps || 0);
    const isComplete = totalSteps > 0 && completedSteps >= totalSteps;

    await client.query(
      `UPDATE pick_sessions
       SET completed_steps = $1,
           failed_steps = $2,
           overridden_steps = $3,
           is_complete = $4,
           completed_at = CASE WHEN $4 THEN NOW() ELSE completed_at END
       WHERE id = $5`,
      [
        completedSteps,
        Number(failedStepCountResult.rows[0].failed_steps || 0),
        Number(overrideCountResult.rows[0].override_steps || 0),
        isComplete,
        session.id,
      ]
    );

    if (isComplete) {
      await client.query(
        `UPDATE work_orders
         SET completed_quantity = completed_quantity + 1,
             status = CASE WHEN completed_quantity + 1 >= target_quantity THEN 'completed' ELSE status END,
             actual_end = CASE WHEN completed_quantity + 1 >= target_quantity THEN NOW() ELSE actual_end END,
             closed_by = CASE WHEN completed_quantity + 1 >= target_quantity THEN $2 ELSE closed_by END,
             closed_at = CASE WHEN completed_quantity + 1 >= target_quantity THEN NOW() ELSE closed_at END,
             updated_at = NOW()
         WHERE id = $1`,
        [session.wo_id, req.user?.id || null]
      );
    }

    if (pick_result === 'fail' || pick_result === 'timeout') {
      await client.query(
        `INSERT INTO error_logs
          (pick_event_id, session_id, wo_id, station_id, operator_id, alert_type, source, severity, status, message, details)
         VALUES
          ($1, $2, $3, $4, $5, $6, 'manual', 'warning', 'open', $7, $8::jsonb)`,
        [
          eventResult.rows[0].id,
          session.id,
          session.wo_id,
          session.station_id,
          req.user?.id || null,
          pick_result === 'timeout' ? 'sequence_skip' : 'wrong_part',
          pick_result === 'timeout' ? 'Pick step timed out' : 'Pick verification failed',
          JSON.stringify({ step_id: step.id, step_no: step.step_no }),
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: eventResult.rows[0], message: 'Pick event recorded successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Record pick event error:', error);
    res.status(500).json({ success: false, message: 'Failed to record pick event' });
  } finally {
    client.release();
  }
};

module.exports = {
  getPickExecutionData,
  startPickSession,
  recordPickEvent,
};
