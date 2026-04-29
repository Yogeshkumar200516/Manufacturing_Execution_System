const db = require('../config/config');

const shiftOptions = ['morning', 'afternoon', 'night', 'general'];

const getOperatorAssignments = async (_req, res) => {
  try {
    const [assignmentsResult, operatorsResult, workOrdersResult, stationsResult, shiftAssignmentsResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT woa.id, woa.wo_id, woa.operator_id, woa.assigned_by, woa.assigned_at, woa.unassigned_at, woa.is_primary,
                u.full_name AS operator_name, u.employee_id, u.rfid_tag,
                assigner.full_name AS assigned_by_name,
                wo.wo_number, wo.status AS wo_status, wo.shift AS wo_shift,
                st.name AS station_name, st.code AS station_code,
                p.product_name
         FROM work_order_operator_assignments woa
         JOIN users u ON u.id = woa.operator_id
         LEFT JOIN users assigner ON assigner.id = woa.assigned_by
         JOIN work_orders wo ON wo.id = woa.wo_id
         JOIN stations st ON st.id = wo.station_id
         JOIN products p ON p.id = wo.product_id
         ORDER BY woa.assigned_at DESC`
      ),
      db.query(
        `SELECT id, employee_id, full_name, username, rfid_tag, status
         FROM users
         WHERE role = 'operator' AND status = 'active' AND deleted_at IS NULL
         ORDER BY full_name ASC`
      ),
      db.query(
        `SELECT wo.id, wo.wo_number, wo.status, wo.shift, wo.station_id, wo.target_quantity, wo.completed_quantity,
                st.name AS station_name, p.product_name
         FROM work_orders wo
         JOIN stations st ON st.id = wo.station_id
         JOIN products p ON p.id = wo.product_id
         WHERE wo.status IN ('released', 'in_progress', 'paused')
         ORDER BY wo.created_at DESC`
      ),
      db.query(
        `SELECT st.id, st.code, st.name, pl.name AS line_name
         FROM stations st
         JOIN production_lines pl ON pl.id = st.line_id
         WHERE st.is_active = TRUE
         ORDER BY pl.name ASC, st.name ASC`
      ),
      db.query(
        `SELECT usa.id, usa.user_id, usa.station_id, usa.shift, usa.shift_date, usa.start_time, usa.end_time, usa.notes,
                u.full_name AS operator_name, st.name AS station_name
         FROM user_shift_assignments usa
         JOIN users u ON u.id = usa.user_id
         LEFT JOIN stations st ON st.id = usa.station_id
         ORDER BY usa.shift_date DESC, usa.created_at DESC`
      ),
      db.query(
        `SELECT
            COUNT(*) FILTER (WHERE unassigned_at IS NULL) AS active_assignments,
            COUNT(*) FILTER (WHERE is_primary = TRUE AND unassigned_at IS NULL) AS primary_assignments,
            (SELECT COUNT(*) FROM user_shift_assignments WHERE shift_date = CURRENT_DATE) AS today_shift_plans,
            (SELECT COUNT(*) FROM pick_sessions WHERE is_complete = FALSE) AS active_sessions
         FROM work_order_operator_assignments`
      ),
    ]);

    res.json({
      success: true,
      data: {
        assignments: assignmentsResult.rows,
        operators: operatorsResult.rows,
        work_orders: workOrdersResult.rows,
        stations: stationsResult.rows,
        shift_assignments: shiftAssignmentsResult.rows,
        summary: summaryResult.rows[0],
        shift_options: shiftOptions,
      },
    });
  } catch (error) {
    console.error('Get operator assignments error:', error);
    res.status(500).json({ success: false, message: 'Failed to load operator assignment data' });
  }
};

const assignOperator = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { wo_id, operator_id, is_primary = true } = req.body;

    if (!wo_id || !operator_id) {
      return res.status(400).json({ success: false, message: 'Work order and operator are required' });
    }

    await client.query('BEGIN');

    if (is_primary) {
      await client.query(
        `UPDATE work_order_operator_assignments
         SET is_primary = FALSE
         WHERE wo_id = $1 AND unassigned_at IS NULL`,
        [wo_id]
      );
    }

    const result = await client.query(
      `INSERT INTO work_order_operator_assignments (wo_id, operator_id, assigned_by, is_primary)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [wo_id, operator_id, req.user?.id || null, is_primary]
    );

    await client.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values, notes)
       VALUES ($1, 'user_assign', 'work_order_operator_assignments', $2, $3::jsonb, 'Operator assigned to work order')`,
      [req.user?.id || null, result.rows[0].id, JSON.stringify({ wo_id, operator_id, is_primary })]
    );

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: result.rows[0], message: 'Operator assigned successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Assign operator error:', error);
    res.status(500).json({ success: false, message: 'Failed to assign operator' });
  } finally {
    client.release();
  }
};

const unassignOperator = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE work_order_operator_assignments
       SET unassigned_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Operator unassigned successfully' });
  } catch (error) {
    console.error('Unassign operator error:', error);
    res.status(500).json({ success: false, message: 'Failed to unassign operator' });
  }
};

const createShiftAssignment = async (req, res) => {
  try {
    const { user_id, station_id, shift, shift_date, start_time, end_time, notes } = req.body;

    if (!user_id || !shift || !shift_date) {
      return res.status(400).json({ success: false, message: 'Operator, shift, and shift date are required' });
    }

    const result = await db.query(
      `INSERT INTO user_shift_assignments (user_id, station_id, shift, shift_date, start_time, end_time, notes, assigned_by)
       VALUES ($1, $2, $3, $4::date, $5, $6, $7, $8)
       RETURNING *`,
      [user_id, station_id || null, shift, shift_date, start_time || null, end_time || null, notes?.trim() || null, req.user?.id || null]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Shift assignment created successfully' });
  } catch (error) {
    console.error('Create shift assignment error:', error);
    res.status(500).json({ success: false, message: 'Failed to create shift assignment' });
  }
};

module.exports = {
  getOperatorAssignments,
  assignOperator,
  unassignOperator,
  createShiftAssignment,
};
