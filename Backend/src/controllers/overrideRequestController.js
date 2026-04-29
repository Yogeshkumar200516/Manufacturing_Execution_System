const db = require('../config/config');

const overrideReasons = ['hardware_malfunction', 'part_shortage', 'supervisor_decision', 'emergency', 'calibration_issue', 'other'];

const getOverrideRequestsForOperator = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT orq.id, orq.pick_event_id, orq.session_id, orq.wo_id, orq.step_id, orq.requested_by, orq.reason, orq.notes,
              orq.status, orq.reviewed_by, orq.reviewed_at, orq.review_notes, orq.created_at,
              wo.wo_number, ps.unit_serial_no,
              ast.step_no, ast.step_name, ast.instruction_text,
              reviewer.full_name AS reviewed_by_name
       FROM override_requests orq
       JOIN work_orders wo ON wo.id = orq.wo_id
       JOIN pick_sessions ps ON ps.id = orq.session_id
       JOIN assembly_steps ast ON ast.id = orq.step_id
       LEFT JOIN users reviewer ON reviewer.id = orq.reviewed_by
       WHERE orq.requested_by = $1
       ORDER BY orq.created_at DESC`,
      [req.user?.id || null]
    );

    const sessionOptions = await db.query(
      `SELECT ps.id, ps.wo_id, ps.unit_serial_no, ps.started_at, wo.wo_number, st.name AS station_name
       FROM pick_sessions ps
       JOIN work_orders wo ON wo.id = ps.wo_id
       JOIN stations st ON st.id = ps.station_id
       WHERE ps.operator_id = $1 AND ps.is_complete = FALSE
       ORDER BY ps.started_at DESC`,
      [req.user?.id || null]
    );

    const sessionStepsResult = await db.query(
      `SELECT ps.id AS session_id, ast.id AS step_id, ast.step_no, ast.step_name, ast.instruction_text,
              latest_event.id AS pick_event_id
       FROM pick_sessions ps
       JOIN assembly_steps ast ON ast.sequence_id = ps.sequence_id
       LEFT JOIN LATERAL (
         SELECT pe.id
         FROM pick_events pe
         WHERE pe.session_id = ps.id AND pe.step_id = ast.id
         ORDER BY pe.created_at DESC
         LIMIT 1
       ) latest_event ON TRUE
       WHERE ps.operator_id = $1 AND ps.is_complete = FALSE
       ORDER BY ps.started_at DESC, ast.step_no ASC`,
      [req.user?.id || null]
    );

    const stepsBySession = sessionStepsResult.rows.reduce((acc, row) => {
      if (!acc[row.session_id]) acc[row.session_id] = [];
      acc[row.session_id].push({
        step_id: row.step_id,
        step_no: row.step_no,
        step_name: row.step_name,
        instruction_text: row.instruction_text,
        pick_event_id: row.pick_event_id,
      });
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        requests: result.rows,
        active_sessions: sessionOptions.rows.map((session) => ({
          ...session,
          steps: stepsBySession[session.id] || [],
        })),
        override_reasons: overrideReasons,
      },
    });
  } catch (error) {
    console.error('Get override requests for operator error:', error);
    res.status(500).json({ success: false, message: 'Failed to load override requests' });
  }
};

const createOverrideRequest = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { session_id, step_id, pick_event_id, reason, notes } = req.body;

    if (!session_id || !step_id || !reason) {
      return res.status(400).json({ success: false, message: 'Session, step, and reason are required' });
    }

    await client.query('BEGIN');

    const sessionResult = await client.query('SELECT * FROM pick_sessions WHERE id = $1', [session_id]);
    if (!sessionResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Pick session not found' });
    }

    const session = sessionResult.rows[0];

    const result = await client.query(
      `INSERT INTO override_requests
        (pick_event_id, session_id, wo_id, step_id, requested_by, reason, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING *`,
      [pick_event_id || null, session.id, session.wo_id, step_id, req.user?.id || null, reason, notes?.trim() || null]
    );

    await client.query(
      `INSERT INTO notifications (recipient_id, title, message, type, entity_type, entity_id)
       SELECT u.id, 'New override request', $1, 'workflow', 'override_requests', $2
       FROM users u
       WHERE u.role = 'line_supervisor' AND u.status = 'active' AND u.deleted_at IS NULL`,
      [`Operator requested override for session ${session.id}`, result.rows[0].id]
    );

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: result.rows[0], message: 'Override request submitted successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create override request error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit override request' });
  } finally {
    client.release();
  }
};

module.exports = {
  getOverrideRequestsForOperator,
  createOverrideRequest,
};
