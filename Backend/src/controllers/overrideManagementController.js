const db = require('../config/config');

const getOverrideManagementData = async (_req, res) => {
  try {
    const [requestsResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT orq.id, orq.pick_event_id, orq.session_id, orq.wo_id, orq.step_id, orq.requested_by, orq.reason, orq.notes,
                orq.status, orq.reviewed_by, orq.reviewed_at, orq.review_notes, orq.created_at,
                req_user.full_name AS requested_by_name,
                reviewer.full_name AS reviewed_by_name,
                wo.wo_number,
                st.name AS station_name,
                ps.unit_serial_no,
                ast.step_no, ast.step_name, ast.instruction_text,
                pe.pick_result, pe.actual_weight_g, pe.rfid_scanned, pe.barcode_scanned
         FROM override_requests orq
         JOIN users req_user ON req_user.id = orq.requested_by
         LEFT JOIN users reviewer ON reviewer.id = orq.reviewed_by
         JOIN work_orders wo ON wo.id = orq.wo_id
         JOIN pick_sessions ps ON ps.id = orq.session_id
         JOIN stations st ON st.id = ps.station_id
         JOIN assembly_steps ast ON ast.id = orq.step_id
         LEFT JOIN pick_events pe ON pe.id = orq.pick_event_id
         ORDER BY
           CASE orq.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
           orq.created_at DESC`
      ),
      db.query(
        `SELECT
            COUNT(*) FILTER (WHERE status = 'pending') AS pending_requests,
            COUNT(*) FILTER (WHERE status = 'approved') AS approved_requests,
            COUNT(*) FILTER (WHERE status = 'rejected') AS rejected_requests,
            COUNT(*) AS total_requests
         FROM override_requests`
      ),
    ]);

    res.json({
      success: true,
      data: {
        requests: requestsResult.rows,
        summary: summaryResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Get override management data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load override management data' });
  }
};

const reviewOverrideRequest = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const { status, review_notes } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: 'Review status is required' });
    }

    await client.query('BEGIN');

    const requestResult = await client.query('SELECT * FROM override_requests WHERE id = $1', [id]);
    if (!requestResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Override request not found' });
    }

    const requestItem = requestResult.rows[0];

    const result = await client.query(
      `UPDATE override_requests
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), review_notes = $3
       WHERE id = $4
       RETURNING *`,
      [status, req.user?.id || null, review_notes?.trim() || null, id]
    );

    if (status === 'approved' && requestItem.pick_event_id) {
      await client.query(
        `UPDATE pick_events
         SET pick_result = 'override',
             override_reason = COALESCE(override_reason, $1),
             override_notes = COALESCE(override_notes, $2),
             overridden_by = $3,
             overridden_at = NOW()
         WHERE id = $4`,
        [requestItem.reason, review_notes?.trim() || requestItem.notes || null, req.user?.id || null, requestItem.pick_event_id]
      );
    }

    await client.query(
      `INSERT INTO notifications (recipient_id, title, message, type, entity_type, entity_id)
       VALUES ($1, $2, $3, 'workflow', 'override_requests', $4)`,
      [
        requestItem.requested_by,
        `Override request ${status}`,
        review_notes?.trim() || `Your override request has been ${status}.`,
        id,
      ]
    );

    await client.query('COMMIT');

    res.json({ success: true, data: result.rows[0], message: `Override request ${status} successfully` });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Review override request error:', error);
    res.status(500).json({ success: false, message: 'Failed to review override request' });
  } finally {
    client.release();
  }
};

module.exports = {
  getOverrideManagementData,
  reviewOverrideRequest,
};
