const db = require('../config/config');
const { createAuditLog } = require('../utils/auditLogger');

const toRoleArrayLiteral = (roles = []) => `{${roles.join(',')}}`;

const getSystemSettingsData = async (_req, res) => {
  try {
    const [
      settingsResult,
      thresholdsResult,
      alertRulesResult,
      ledRulesResult,
      voicePromptsResult,
      devicesResult,
      stationsResult,
    ] = await Promise.all([
      db.query(
        `SELECT id, key, value, data_type, description, is_sensitive, updated_by, updated_at
         FROM system_settings
         ORDER BY key ASC`
      ),
      db.query(
        `SELECT
            ht.id,
            ht.device_id,
            ht.station_id,
            ht.threshold_name,
            ht.min_value,
            ht.max_value,
            ht.unit,
            ht.action_on_breach,
            ht.is_active,
            ht.updated_at,
            hd.device_code,
            hd.device_type AS hardware_type,
            st.name AS station_name
         FROM hardware_thresholds ht
         LEFT JOIN hardware_devices hd ON hd.id = ht.device_id
         LEFT JOIN stations st ON st.id = ht.station_id
         ORDER BY ht.updated_at DESC, ht.threshold_name ASC`
      ),
      db.query(
        `SELECT id, name, description, alert_type, severity_threshold, conditions, notify_roles, cooldown_seconds, is_active, created_at
         FROM alert_rules
         ORDER BY created_at DESC, name ASC`
      ),
      db.query(
        `SELECT id, name, trigger_event, led_color, blink_pattern, duration_ms, priority, is_active, created_at
         FROM led_rules
         ORDER BY priority DESC, created_at DESC`
      ),
      db.query(
        `SELECT id, trigger_event, language, text_template, audio_url, is_active, created_at
         FROM voice_prompts
         ORDER BY created_at DESC, trigger_event ASC`
      ),
      db.query(
        `SELECT id, device_code, device_type AS hardware_type
         FROM hardware_devices
         ORDER BY device_code ASC`
      ),
      db.query(
        `SELECT id, name
         FROM stations
         WHERE is_active = TRUE
         ORDER BY name ASC`
      ),
    ]);

    res.json({
      success: true,
      data: {
        settings: settingsResult.rows,
        hardware_thresholds: thresholdsResult.rows,
        alert_rules: alertRulesResult.rows,
        led_rules: ledRulesResult.rows,
        voice_prompts: voicePromptsResult.rows,
        device_options: devicesResult.rows,
        station_options: stationsResult.rows,
        role_options: ['plant_manager', 'production_engineer', 'line_supervisor', 'operator'],
        severity_options: ['info', 'warning', 'critical', 'fatal'],
        led_color_options: ['green', 'red', 'yellow', 'blue', 'white', 'off'],
      },
    });
  } catch (error) {
    console.error('Get system settings data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load system settings data' });
  }
};

const updateSystemSetting = async (req, res) => {
  try {
    const { id } = req.params;
    const { value } = req.body;

    const existingResult = await db.query(`SELECT * FROM system_settings WHERE id = $1`, [id]);
    if (!existingResult.rows.length) {
      return res.status(404).json({ success: false, message: 'System setting not found' });
    }

    const result = await db.query(
      `UPDATE system_settings
       SET value = $1,
           updated_by = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [value ?? null, req.user?.id || null, id]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'system_setting',
      entityId: id,
      oldValues: existingResult.rows[0],
      newValues: result.rows[0],
      notes: `Updated system setting ${existingResult.rows[0].key}`,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, data: result.rows[0], message: 'System setting updated successfully' });
  } catch (error) {
    console.error('Update system setting error:', error);
    res.status(500).json({ success: false, message: 'Failed to update system setting' });
  }
};

const updateHardwareThreshold = async (req, res) => {
  try {
    const { id } = req.params;
    const { min_value, max_value, unit, action_on_breach, is_active } = req.body;

    const existingResult = await db.query(`SELECT * FROM hardware_thresholds WHERE id = $1`, [id]);
    if (!existingResult.rows.length) {
      return res.status(404).json({ success: false, message: 'Hardware threshold not found' });
    }

    const result = await db.query(
      `UPDATE hardware_thresholds
       SET min_value = $1,
           max_value = $2,
           unit = $3,
           action_on_breach = $4,
           is_active = $5,
           updated_by = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        min_value ?? null,
        max_value ?? null,
        unit || null,
        action_on_breach || null,
        typeof is_active === 'boolean' ? is_active : existingResult.rows[0].is_active,
        req.user?.id || null,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'hardware_threshold',
      entityId: id,
      oldValues: existingResult.rows[0],
      newValues: result.rows[0],
      notes: 'Updated hardware threshold configuration',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, data: result.rows[0], message: 'Hardware threshold updated successfully' });
  } catch (error) {
    console.error('Update hardware threshold error:', error);
    res.status(500).json({ success: false, message: 'Failed to update hardware threshold' });
  }
};

const updateAlertRule = async (req, res) => {
  try {
    const { id } = req.params;
    const { severity_threshold, cooldown_seconds, notify_roles, is_active } = req.body;

    const existingResult = await db.query(`SELECT * FROM alert_rules WHERE id = $1`, [id]);
    if (!existingResult.rows.length) {
      return res.status(404).json({ success: false, message: 'Alert rule not found' });
    }

    const result = await db.query(
      `UPDATE alert_rules
       SET severity_threshold = $1,
           cooldown_seconds = $2,
           notify_roles = $3::user_role[],
           is_active = $4
       WHERE id = $5
       RETURNING *`,
      [
        severity_threshold || null,
        cooldown_seconds ?? existingResult.rows[0].cooldown_seconds ?? 60,
        toRoleArrayLiteral(notify_roles || existingResult.rows[0].notify_roles || []),
        typeof is_active === 'boolean' ? is_active : existingResult.rows[0].is_active,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'alert_rule',
      entityId: id,
      oldValues: existingResult.rows[0],
      newValues: result.rows[0],
      notes: 'Updated alert rule configuration',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, data: result.rows[0], message: 'Alert rule updated successfully' });
  } catch (error) {
    console.error('Update alert rule error:', error);
    res.status(500).json({ success: false, message: 'Failed to update alert rule' });
  }
};

const updateLedRule = async (req, res) => {
  try {
    const { id } = req.params;
    const { led_color, blink_pattern, duration_ms, priority, is_active } = req.body;

    const existingResult = await db.query(`SELECT * FROM led_rules WHERE id = $1`, [id]);
    if (!existingResult.rows.length) {
      return res.status(404).json({ success: false, message: 'LED rule not found' });
    }

    const result = await db.query(
      `UPDATE led_rules
       SET led_color = $1,
           blink_pattern = $2,
           duration_ms = $3,
           priority = $4,
           is_active = $5
       WHERE id = $6
       RETURNING *`,
      [
        led_color || existingResult.rows[0].led_color,
        blink_pattern || existingResult.rows[0].blink_pattern || 'solid',
        duration_ms ?? existingResult.rows[0].duration_ms ?? null,
        priority ?? existingResult.rows[0].priority ?? 5,
        typeof is_active === 'boolean' ? is_active : existingResult.rows[0].is_active,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'led_rule',
      entityId: id,
      oldValues: existingResult.rows[0],
      newValues: result.rows[0],
      notes: 'Updated LED rule configuration',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, data: result.rows[0], message: 'LED rule updated successfully' });
  } catch (error) {
    console.error('Update LED rule error:', error);
    res.status(500).json({ success: false, message: 'Failed to update LED rule' });
  }
};

const updateVoicePrompt = async (req, res) => {
  try {
    const { id } = req.params;
    const { language, text_template, audio_url, is_active } = req.body;

    const existingResult = await db.query(`SELECT * FROM voice_prompts WHERE id = $1`, [id]);
    if (!existingResult.rows.length) {
      return res.status(404).json({ success: false, message: 'Voice prompt not found' });
    }

    const result = await db.query(
      `UPDATE voice_prompts
       SET language = $1,
           text_template = $2,
           audio_url = $3,
           is_active = $4
       WHERE id = $5
       RETURNING *`,
      [
        language || existingResult.rows[0].language || 'en',
        text_template || existingResult.rows[0].text_template,
        audio_url || null,
        typeof is_active === 'boolean' ? is_active : existingResult.rows[0].is_active,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'voice_prompt',
      entityId: id,
      oldValues: existingResult.rows[0],
      newValues: result.rows[0],
      notes: 'Updated voice prompt configuration',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, data: result.rows[0], message: 'Voice prompt updated successfully' });
  } catch (error) {
    console.error('Update voice prompt error:', error);
    res.status(500).json({ success: false, message: 'Failed to update voice prompt' });
  }
};

module.exports = {
  getSystemSettingsData,
  updateSystemSetting,
  updateHardwareThreshold,
  updateAlertRule,
  updateLedRule,
  updateVoicePrompt,
};
