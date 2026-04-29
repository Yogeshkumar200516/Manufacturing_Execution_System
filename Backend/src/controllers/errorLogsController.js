const db = require('../config/config');

const getErrorLogsData = async (req, res) => {
  try {
    const { severity, status, station_id } = req.query;

    const filters = [];
    const params = [];

    if (severity) {
      params.push(severity);
      filters.push(`el.severity = $${params.length}`);
    }
    if (status) {
      params.push(status);
      filters.push(`el.status = $${params.length}`);
    }
    if (station_id) {
      params.push(station_id);
      filters.push(`el.station_id = $${params.length}`);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [logsResult, stationsResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT el.id, el.pick_event_id, el.session_id, el.wo_id, el.station_id, el.operator_id, el.device_id, el.alert_type,
                el.source, el.severity, el.status, el.message, el.details, el.buzzer_triggered, el.display_shown, el.led_flashed,
                el.acknowledged_by, el.acknowledged_at, el.resolved_by, el.resolved_at, el.resolution_notes,
                el.escalated_to, el.escalated_at, el.created_at,
                st.name AS station_name, st.code AS station_code,
                op.full_name AS operator_name,
                hd.device_code,
                ack.full_name AS acknowledged_by_name,
                resolver.full_name AS resolved_by_name,
                escalated.full_name AS escalated_to_name,
                wo.wo_number
         FROM error_logs el
         JOIN stations st ON st.id = el.station_id
         LEFT JOIN users op ON op.id = el.operator_id
         LEFT JOIN hardware_devices hd ON hd.id = el.device_id
         LEFT JOIN users ack ON ack.id = el.acknowledged_by
         LEFT JOIN users resolver ON resolver.id = el.resolved_by
         LEFT JOIN users escalated ON escalated.id = el.escalated_to
         LEFT JOIN work_orders wo ON wo.id = el.wo_id
         ${whereClause}
         ORDER BY el.created_at DESC`,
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
            COUNT(*) AS total_logs,
            COUNT(*) FILTER (WHERE status IN ('open', 'acknowledged', 'escalated')) AS open_logs,
            COUNT(*) FILTER (WHERE severity IN ('critical', 'fatal')) AS critical_logs,
            COUNT(*) FILTER (WHERE status = 'resolved') AS resolved_logs
         FROM error_logs`
      ),
    ]);

    res.json({
      success: true,
      data: {
        logs: logsResult.rows,
        stations: stationsResult.rows,
        summary: summaryResult.rows[0],
        severity_options: ['info', 'warning', 'critical', 'fatal'],
        status_options: ['open', 'acknowledged', 'resolved', 'escalated'],
      },
    });
  } catch (error) {
    console.error('Get error logs data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load error logs data' });
  }
};

const acknowledgeErrorLog = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE error_logs
       SET status = 'acknowledged',
           acknowledged_by = $1,
           acknowledged_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [req.user?.id || null, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Error log not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Error log acknowledged successfully' });
  } catch (error) {
    console.error('Acknowledge error log error:', error);
    res.status(500).json({ success: false, message: 'Failed to acknowledge error log' });
  }
};

const resolveErrorLog = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolution_notes } = req.body;

    const result = await db.query(
      `UPDATE error_logs
       SET status = 'resolved',
           resolved_by = $1,
           resolved_at = NOW(),
           resolution_notes = $2
       WHERE id = $3
       RETURNING *`,
      [req.user?.id || null, resolution_notes?.trim() || null, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Error log not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Error log resolved successfully' });
  } catch (error) {
    console.error('Resolve error log error:', error);
    res.status(500).json({ success: false, message: 'Failed to resolve error log' });
  }
};

const escalateErrorLog = async (req, res) => {
  try {
    const { id } = req.params;
    const { escalated_to, resolution_notes } = req.body;

    const result = await db.query(
      `UPDATE error_logs
       SET status = 'escalated',
           escalated_to = $1,
           escalated_at = NOW(),
           resolution_notes = $2
       WHERE id = $3
       RETURNING *`,
      [escalated_to || null, resolution_notes?.trim() || null, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Error log not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Error log escalated successfully' });
  } catch (error) {
    console.error('Escalate error log error:', error);
    res.status(500).json({ success: false, message: 'Failed to escalate error log' });
  }
};

module.exports = {
  getErrorLogsData,
  acknowledgeErrorLog,
  resolveErrorLog,
  escalateErrorLog,
};
