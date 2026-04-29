const db = require('../config/config');

const getSessionSummaryData = async (req, res) => {
  try {
    const sessionsResult = await db.query(
      `SELECT ps.id, ps.wo_id, ps.operator_id, ps.station_id, ps.sequence_id, ps.unit_serial_no, ps.shift, ps.started_at,
              ps.completed_at, ps.total_steps, ps.completed_steps, ps.failed_steps, ps.overridden_steps, ps.is_complete, ps.notes,
              wo.wo_number, st.name AS station_name, st.code AS station_code,
              p.product_name, p.product_number,
              seq.sequence_name
       FROM pick_sessions ps
       JOIN work_orders wo ON wo.id = ps.wo_id
       JOIN stations st ON st.id = ps.station_id
       JOIN products p ON p.id = wo.product_id
       JOIN assembly_sequences seq ON seq.id = ps.sequence_id
       WHERE ps.operator_id = $1
       ORDER BY ps.started_at DESC`,
      [req.user?.id || null]
    );

    const sessionIds = sessionsResult.rows.map((row) => row.id);

    let eventRows = [];
    if (sessionIds.length) {
      const eventsResult = await db.query(
        `SELECT pe.id, pe.session_id, pe.step_id, pe.step_no, pe.pick_result, pe.verification_method,
                pe.actual_weight_g, pe.expected_weight_g, pe.rfid_match, pe.override_reason, pe.response_time_ms,
                pe.pick_confirmed_at, ast.step_name, pm.part_name
         FROM pick_events pe
         JOIN assembly_steps ast ON ast.id = pe.step_id
         JOIN parts_master pm ON pm.id = pe.part_id
         WHERE pe.session_id = ANY($1::uuid[])
         ORDER BY pe.session_id, pe.step_no ASC, pe.created_at DESC`,
        [sessionIds]
      );
      eventRows = eventsResult.rows;
    }

    const latestEventsBySessionStep = eventRows.reduce((acc, row) => {
      const key = `${row.session_id}-${row.step_id}`;
      if (!acc[key]) acc[key] = row;
      return acc;
    }, {});

    const eventsBySession = {};
    Object.values(latestEventsBySessionStep).forEach((row) => {
      if (!eventsBySession[row.session_id]) eventsBySession[row.session_id] = [];
      eventsBySession[row.session_id].push(row);
    });

    const sessions = sessionsResult.rows.map((session) => {
      const events = eventsBySession[session.id] || [];
      const totalResponseTime = events.reduce((sum, item) => sum + Number(item.response_time_ms || 0), 0);
      const averageResponseTime = events.length ? Math.round(totalResponseTime / events.length) : 0;

      return {
        ...session,
        events,
        average_response_time_ms: averageResponseTime,
        pass_count: events.filter((item) => item.pick_result === 'pass').length,
        fail_count: events.filter((item) => item.pick_result === 'fail' || item.pick_result === 'timeout').length,
        override_count: events.filter((item) => item.pick_result === 'override').length,
      };
    });

    const summary = {
      total_sessions: sessions.length,
      completed_sessions: sessions.filter((session) => session.is_complete).length,
      average_steps_completed:
        sessions.length
          ? Math.round(sessions.reduce((sum, session) => sum + Number(session.completed_steps || 0), 0) / sessions.length)
          : 0,
    };

    res.json({
      success: true,
      data: {
        summary,
        sessions,
      },
    });
  } catch (error) {
    console.error('Get session summary data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load session summary data' });
  }
};

module.exports = {
  getSessionSummaryData,
};
