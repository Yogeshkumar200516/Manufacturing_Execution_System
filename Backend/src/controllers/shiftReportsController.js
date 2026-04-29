const db = require('../config/config');
const { createAuditLog } = require('../utils/auditLogger');

const getShiftReportsData = async (req, res) => {
  try {
    const { date_from, date_to, shift, station_id } = req.query;

    const filters = [];
    const params = [];

    if (date_from) {
      params.push(date_from);
      filters.push(`sr.report_date >= $${params.length}`);
    }

    if (date_to) {
      params.push(date_to);
      filters.push(`sr.report_date <= $${params.length}`);
    }

    if (shift) {
      params.push(shift);
      filters.push(`sr.shift = $${params.length}`);
    }

    if (station_id) {
      params.push(station_id);
      filters.push(`sr.station_id = $${params.length}`);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [summaryResult, reportsResult, stationsResult, performanceResult] = await Promise.all([
      db.query(
        `SELECT
            COUNT(*) AS total_reports,
            COUNT(*) FILTER (WHERE submitted_at IS NOT NULL) AS signed_off_reports,
            COALESCE(ROUND(AVG(COALESCE(oee_score, 0)), 2), 0) AS average_oee,
            COALESCE(ROUND(AVG(COALESCE(quality_rate, 0)), 2), 0) AS average_quality
         FROM shift_reports sr
         ${whereClause}`,
        params
      ),
      db.query(
        `SELECT
            sr.id,
            sr.station_id,
            sr.shift,
            sr.report_date,
            sr.shift_start,
            sr.shift_end,
            sr.total_work_orders,
            sr.completed_work_orders,
            sr.total_picks,
            sr.passed_picks,
            sr.failed_picks,
            sr.overridden_picks,
            sr.total_errors,
            sr.critical_errors,
            sr.avg_pick_time_ms,
            sr.oee_score,
            sr.quality_rate,
            sr.notes,
            sr.submitted_at,
            st.name AS station_name,
            st.code AS station_code,
            pl.name AS line_name,
            supervisor.full_name AS supervisor_name,
            submitter.full_name AS submitted_by_name
         FROM shift_reports sr
         JOIN stations st ON st.id = sr.station_id
         JOIN production_lines pl ON pl.id = st.line_id
         LEFT JOIN users supervisor ON supervisor.id = sr.supervisor_id
         LEFT JOIN users submitter ON submitter.id = sr.submitted_by
         ${whereClause}
         ORDER BY sr.report_date DESC, sr.shift_start DESC, st.name ASC`,
        params
      ),
      db.query(
        `SELECT id, code, name
         FROM stations
         WHERE is_active = TRUE
         ORDER BY name ASC`
      ),
      db.query(
        `SELECT
            st.id,
            st.name AS station_name,
            st.code AS station_code,
            pl.name AS line_name,
            COUNT(sr.id) AS total_reports,
            COALESCE(ROUND(AVG(COALESCE(sr.oee_score, 0)), 2), 0) AS average_oee,
            COALESCE(ROUND(AVG(COALESCE(sr.quality_rate, 0)), 2), 0) AS average_quality,
            COALESCE(SUM(sr.total_errors), 0) AS total_errors,
            COALESCE(SUM(sr.total_picks), 0) AS total_picks
         FROM stations st
         JOIN production_lines pl ON pl.id = st.line_id
         LEFT JOIN shift_reports sr ON sr.station_id = st.id
         GROUP BY st.id, st.name, st.code, pl.name
         ORDER BY average_oee DESC, average_quality DESC, st.name ASC
         LIMIT 6`
      ),
    ]);

    const reports = reportsResult.rows.map((report) => {
      const totalPicks = Number(report.total_picks || 0);
      const passedPicks = Number(report.passed_picks || 0);
      const completedOrders = Number(report.completed_work_orders || 0);
      const totalOrders = Number(report.total_work_orders || 0);

      return {
        ...report,
        first_pass_yield: totalPicks ? Number(((passedPicks / totalPicks) * 100).toFixed(2)) : 0,
        completion_rate: totalOrders ? Number(((completedOrders / totalOrders) * 100).toFixed(2)) : 0,
      };
    });

    res.json({
      success: true,
      data: {
        summary: summaryResult.rows[0],
        reports,
        stations: stationsResult.rows,
        performance_highlights: performanceResult.rows,
        shift_options: ['morning', 'afternoon', 'night', 'general'],
      },
    });
  } catch (error) {
    console.error('Get shift reports data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load shift reports data' });
  }
};

const signOffShiftReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const existingResult = await db.query(
      `SELECT id, notes, submitted_by, submitted_at
       FROM shift_reports
       WHERE id = $1`,
      [id]
    );

    if (!existingResult.rows.length) {
      return res.status(404).json({ success: false, message: 'Shift report not found' });
    }

    const result = await db.query(
      `UPDATE shift_reports
       SET notes = $1,
           submitted_by = $2,
           submitted_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [notes?.trim() || null, req.user?.id || null, id]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'update',
      entityType: 'shift_report',
      entityId: id,
      oldValues: existingResult.rows[0],
      newValues: result.rows[0],
      notes: 'Shift report signed off by line supervisor',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Shift report signed off successfully',
    });
  } catch (error) {
    console.error('Sign off shift report error:', error);
    res.status(500).json({ success: false, message: 'Failed to sign off shift report' });
  }
};

module.exports = {
  getShiftReportsData,
  signOffShiftReport,
};
