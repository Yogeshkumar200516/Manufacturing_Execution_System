const db = require('../config/config');

const getLiveDashboardData = async (_req, res) => {
  try {
    const [stationStatusResult, overrideQueueResult, errorSummaryResult, activeSessionsResult, lineBreakdownResult] = await Promise.all([
      db.query(
        `SELECT v.station_id, v.station_code, v.station_name, v.station_status, v.active_wo_id, v.wo_number,
                v.session_id, v.operator_name, v.completed_steps, v.total_steps, v.progress_pct,
                v.failed_steps, v.overridden_steps, v.session_started_at,
                pl.name AS line_name,
                COALESCE(err.open_errors, 0) AS open_errors,
                COALESCE(ov.pending_overrides, 0) AS pending_overrides
         FROM v_station_live_status v
         JOIN stations s ON s.id = v.station_id
         JOIN production_lines pl ON pl.id = s.line_id
         LEFT JOIN LATERAL (
           SELECT COUNT(*) AS open_errors
           FROM error_logs el
           WHERE el.station_id = v.station_id AND el.status IN ('open', 'acknowledged', 'escalated')
         ) err ON TRUE
         LEFT JOIN LATERAL (
           SELECT COUNT(*) AS pending_overrides
           FROM override_requests orq
           JOIN pick_sessions ps ON ps.id = orq.session_id
           WHERE ps.station_id = v.station_id AND orq.status = 'pending'
         ) ov ON TRUE
         ORDER BY pl.name ASC, v.station_name ASC`
      ),
      db.query(
        `SELECT orq.id, orq.session_id, orq.wo_id, orq.step_id, orq.reason, orq.notes, orq.status, orq.created_at,
                wo.wo_number, st.name AS station_name, ast.step_no, ast.step_name, u.full_name AS operator_name
         FROM override_requests orq
         JOIN pick_sessions ps ON ps.id = orq.session_id
         JOIN work_orders wo ON wo.id = orq.wo_id
         JOIN stations st ON st.id = ps.station_id
         JOIN assembly_steps ast ON ast.id = orq.step_id
         JOIN users u ON u.id = orq.requested_by
         WHERE orq.status = 'pending'
         ORDER BY orq.created_at DESC
         LIMIT 12`
      ),
      db.query(
        `SELECT
            COUNT(*) FILTER (WHERE status IN ('open', 'acknowledged', 'escalated')) AS open_errors,
            COUNT(*) FILTER (WHERE severity IN ('critical', 'fatal') AND status IN ('open', 'acknowledged', 'escalated')) AS critical_errors,
            COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '12 hours') AS errors_last_12h
         FROM error_logs`
      ),
      db.query(
        `SELECT ps.id, ps.wo_id, ps.station_id, ps.operator_id, ps.started_at, ps.completed_steps, ps.total_steps, ps.failed_steps, ps.overridden_steps,
                wo.wo_number, st.name AS station_name, u.full_name AS operator_name
         FROM pick_sessions ps
         JOIN work_orders wo ON wo.id = ps.wo_id
         JOIN stations st ON st.id = ps.station_id
         JOIN users u ON u.id = ps.operator_id
         WHERE ps.is_complete = FALSE
         ORDER BY ps.started_at DESC`
      ),
      db.query(
        `SELECT pl.id, pl.name AS line_name,
                COUNT(*) AS total_stations,
                COUNT(*) FILTER (WHERE v.active_wo_id IS NOT NULL) AS active_stations,
                COALESCE(SUM(v.failed_steps), 0) AS failed_steps,
                COALESCE(SUM(v.overridden_steps), 0) AS overridden_steps
         FROM production_lines pl
         JOIN stations s ON s.line_id = pl.id
         LEFT JOIN v_station_live_status v ON v.station_id = s.id
         WHERE s.is_active = TRUE
         GROUP BY pl.id, pl.name
         ORDER BY pl.name ASC`
      ),
    ]);

    const summary = {
      total_stations: stationStatusResult.rows.length,
      active_stations: stationStatusResult.rows.filter((row) => row.active_wo_id).length,
      active_sessions: activeSessionsResult.rows.length,
      pending_overrides: overrideQueueResult.rows.length,
      open_errors: errorSummaryResult.rows[0]?.open_errors || 0,
      critical_errors: errorSummaryResult.rows[0]?.critical_errors || 0,
    };

    res.json({
      success: true,
      data: {
        summary,
        stations: stationStatusResult.rows,
        overrides: overrideQueueResult.rows,
        active_sessions: activeSessionsResult.rows,
        lines: lineBreakdownResult.rows,
        error_summary: errorSummaryResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Get live dashboard data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load live dashboard data' });
  }
};

module.exports = {
  getLiveDashboardData,
};
