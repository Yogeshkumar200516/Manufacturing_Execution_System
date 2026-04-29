const db = require('../config/config');

const createAuditLog = async ({
  userId = null,
  action,
  entityType = null,
  entityId = null,
  oldValues = null,
  newValues = null,
  notes = null,
  ipAddress = null,
  userAgent = null,
}) => {
  if (!action) return;

  await db.query(
    `INSERT INTO audit_logs (
        user_id,
        action,
        entity_type,
        entity_id,
        old_values,
        new_values,
        ip_address,
        user_agent,
        notes
     ) VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, '')::inet, $8, $9)`,
    [
      userId,
      action,
      entityType,
      entityId,
      oldValues,
      newValues,
      ipAddress || '',
      userAgent || null,
      notes,
    ]
  );
};

module.exports = {
  createAuditLog,
};
