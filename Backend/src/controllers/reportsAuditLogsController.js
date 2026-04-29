const db = require('../config/config');
const { createAuditLog } = require('../utils/auditLogger');

const getReportsAuditLogsData = async (req, res) => {
  try {
    const { action, user_id, entity_type, date_from, date_to } = req.query;

    const filters = [];
    const params = [];

    if (action) {
      params.push(action);
      filters.push(`al.action = $${params.length}`);
    }

    if (user_id) {
      params.push(user_id);
      filters.push(`al.user_id = $${params.length}`);
    }

    if (entity_type) {
      params.push(entity_type);
      filters.push(`al.entity_type = $${params.length}`);
    }

    if (date_from) {
      params.push(date_from);
      filters.push(`al.created_at::date >= $${params.length}`);
    }

    if (date_to) {
      params.push(date_to);
      filters.push(`al.created_at::date <= $${params.length}`);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [summaryResult, logsResult, activityResult, usersResult, entityTypesResult] = await Promise.all([
      db.query(
        `SELECT
            (SELECT COUNT(*) FROM audit_logs al ${whereClause}) AS total_audit_logs,
            (SELECT COUNT(*) FROM audit_logs al ${whereClause ? `${whereClause} AND` : 'WHERE'} al.action = 'config_change') AS config_changes,
            (SELECT COUNT(*) FROM audit_logs al ${whereClause ? `${whereClause} AND` : 'WHERE'} al.action = 'export') AS exports_logged,
            (SELECT COUNT(*) FROM notifications WHERE is_read = FALSE) AS unread_notifications,
            (SELECT COUNT(*) FROM override_requests WHERE status = 'approved') AS approved_overrides,
            (SELECT COUNT(*) FROM error_logs WHERE status IN ('open', 'acknowledged', 'escalated')) AS open_errors`,
        params
      ),
      db.query(
        `SELECT
            al.id,
            al.user_id,
            al.action,
            al.entity_type,
            al.entity_id,
            al.old_values,
            al.new_values,
            al.notes,
            al.ip_address::text AS ip_address,
            al.user_agent,
            al.created_at,
            u.full_name,
            u.username,
            u.role
         FROM audit_logs al
         LEFT JOIN users u ON u.id = al.user_id
         ${whereClause}
         ORDER BY al.created_at DESC
         LIMIT 120`,
        params
      ),
      db.query(
        `SELECT
            DATE(al.created_at) AS activity_date,
            COUNT(*) AS total_actions,
            COUNT(*) FILTER (WHERE al.action = 'config_change') AS config_changes,
            COUNT(*) FILTER (WHERE al.action = 'export') AS exports_logged,
            COUNT(*) FILTER (WHERE al.action = 'override') AS overrides_logged
         FROM audit_logs al
         WHERE al.created_at >= NOW() - INTERVAL '7 days'
         GROUP BY DATE(al.created_at)
         ORDER BY activity_date ASC`
      ),
      db.query(
        `SELECT id, full_name, username
         FROM users
         WHERE deleted_at IS NULL
         ORDER BY full_name ASC`
      ),
      db.query(
        `SELECT DISTINCT entity_type
         FROM audit_logs
         WHERE entity_type IS NOT NULL
         ORDER BY entity_type ASC`
      ),
    ]);

    const reportCards = await db.query(
      `SELECT
          (SELECT COUNT(*) FROM shift_reports) AS shift_reports,
          (SELECT COUNT(*) FROM kpi_snapshots) AS kpi_snapshots,
          (SELECT COUNT(*) FROM user_sessions WHERE revoked_at IS NULL AND expires_at > NOW()) AS active_user_sessions,
          (SELECT COUNT(*) FROM override_requests WHERE status = 'pending') AS pending_overrides`
    );

    res.json({
      success: true,
      data: {
        summary: {
          ...(summaryResult.rows[0] || {}),
          ...(reportCards.rows[0] || {}),
        },
        audit_logs: logsResult.rows,
        activity_trend: activityResult.rows,
        users: usersResult.rows,
        entity_types: entityTypesResult.rows.map((row) => row.entity_type),
        action_options: ['create', 'update', 'delete', 'login', 'logout', 'override', 'export', 'config_change', 'user_assign'],
      },
    });
  } catch (error) {
    console.error('Get reports audit logs data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load reports and audit logs data' });
  }
};

const exportReportsAuditLogs = async (req, res) => {
  try {
    const payload = {
      requested_by: req.user?.username || 'unknown',
      exported_at: new Date().toISOString(),
      filters: req.body?.filters || {},
    };

    await createAuditLog({
      userId: req.user?.id,
      action: 'export',
      entityType: 'reports_audit_logs',
      newValues: payload,
      notes: 'Reports & audit logs export requested',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({
      success: true,
      data: payload,
      message: 'Export has been logged successfully',
    });
  } catch (error) {
    console.error('Export reports audit logs error:', error);
    res.status(500).json({ success: false, message: 'Failed to log export request' });
  }
};

module.exports = {
  getReportsAuditLogsData,
  exportReportsAuditLogs,
};
