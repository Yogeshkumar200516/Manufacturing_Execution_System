const db = require('../config/config');

const getManagerDashboardData = async (_req, res) => {
  try {
    const [plantSummaryResult, lineKpiResult, stationHealthResult, recentReportsResult, recentSnapshotsResult, trendResult] = await Promise.all([
      db.query(
        `SELECT
            (SELECT COUNT(*) FROM work_orders WHERE status IN ('released', 'in_progress', 'paused')) AS active_work_orders,
            (SELECT COUNT(*) FROM work_orders WHERE status = 'completed') AS completed_work_orders,
            (SELECT COUNT(*) FROM pick_sessions WHERE is_complete = FALSE) AS active_sessions,
            (SELECT COUNT(*) FROM error_logs WHERE status IN ('open', 'acknowledged', 'escalated')) AS open_errors,
            (SELECT ROUND(AVG(COALESCE(quality_rate, 0)), 2) FROM shift_reports) AS avg_quality_rate,
            (SELECT ROUND(AVG(COALESCE(oee_score, 0)), 2) FROM shift_reports) AS avg_oee_score`
      ),
      db.query(
        `SELECT pl.id, pl.name AS line_name,
                COUNT(DISTINCT s.id) AS total_stations,
                COUNT(DISTINCT wo.id) FILTER (WHERE wo.status IN ('released', 'in_progress', 'paused')) AS active_work_orders,
                COUNT(DISTINCT ps.id) FILTER (WHERE ps.is_complete = FALSE) AS active_sessions,
                COALESCE(SUM(ps.completed_steps), 0) AS completed_steps,
                COALESCE(SUM(ps.failed_steps), 0) AS failed_steps
         FROM production_lines pl
         LEFT JOIN stations s ON s.line_id = pl.id
         LEFT JOIN work_orders wo ON wo.station_id = s.id
         LEFT JOIN pick_sessions ps ON ps.station_id = s.id
         GROUP BY pl.id, pl.name
         ORDER BY pl.name ASC`
      ),
      db.query(
        `SELECT s.id, s.code, s.name, s.status, pl.name AS line_name,
                COALESCE(err.open_errors, 0) AS open_errors,
                COALESCE(v.progress_pct, 0) AS progress_pct,
                v.wo_number,
                v.operator_name
         FROM stations s
         JOIN production_lines pl ON pl.id = s.line_id
         LEFT JOIN v_station_live_status v ON v.station_id = s.id
         LEFT JOIN LATERAL (
           SELECT COUNT(*) AS open_errors
           FROM error_logs el
           WHERE el.station_id = s.id AND el.status IN ('open', 'acknowledged', 'escalated')
         ) err ON TRUE
         WHERE s.is_active = TRUE
         ORDER BY pl.name ASC, s.name ASC`
      ),
      db.query(
        `SELECT sr.id, sr.station_id, sr.shift, sr.report_date, sr.total_work_orders, sr.completed_work_orders,
                sr.total_picks, sr.passed_picks, sr.failed_picks, sr.overridden_picks, sr.total_errors,
                sr.oee_score, sr.quality_rate, st.name AS station_name
         FROM shift_reports sr
         JOIN stations st ON st.id = sr.station_id
         ORDER BY sr.report_date DESC, sr.created_at DESC
         LIMIT 8`
      ),
      db.query(
        `SELECT ks.id, ks.snapshot_type, ks.period_start, ks.period_end, ks.metrics,
                p.name AS plant_name, pl.name AS line_name, st.name AS station_name
         FROM kpi_snapshots ks
         LEFT JOIN plants p ON p.id = ks.plant_id
         LEFT JOIN production_lines pl ON pl.id = ks.line_id
         LEFT JOIN stations st ON st.id = ks.station_id
         ORDER BY ks.created_at DESC
         LIMIT 8`
      ),
      db.query(
        `SELECT DATE(ps.started_at) AS metric_date,
                COUNT(*) AS sessions_started,
                COALESCE(SUM(ps.completed_steps), 0) AS completed_steps,
                COALESCE(SUM(ps.failed_steps), 0) AS failed_steps,
                COALESCE(SUM(ps.overridden_steps), 0) AS override_steps
         FROM pick_sessions ps
         WHERE ps.started_at >= NOW() - INTERVAL '7 days'
         GROUP BY DATE(ps.started_at)
         ORDER BY metric_date ASC`
      ),
    ]);

    res.json({
      success: true,
      data: {
        summary: plantSummaryResult.rows[0],
        line_kpis: lineKpiResult.rows,
        station_health: stationHealthResult.rows,
        recent_shift_reports: recentReportsResult.rows,
        recent_kpi_snapshots: recentSnapshotsResult.rows,
        trend: trendResult.rows,
      },
    });
  } catch (error) {
    console.error('Get manager dashboard data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load manager dashboard data' });
  }
};

module.exports = {
  getManagerDashboardData,
};
