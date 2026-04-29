const db = require('../config/config');
const { createAuditLog } = require('../utils/auditLogger');

const toRoleArrayLiteral = (roles = []) => `{${roles.join(',')}}`;

const getConfigurationRulesData = async (_req, res) => {
  try {
    const [alertRulesResult, ledRulesResult, voicePromptsResult] = await Promise.all([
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
    ]);

    res.json({
      success: true,
      data: {
        alert_rules: alertRulesResult.rows,
        led_rules: ledRulesResult.rows,
        voice_prompts: voicePromptsResult.rows,
        role_options: ['plant_manager', 'production_engineer', 'line_supervisor', 'operator'],
        severity_options: ['info', 'warning', 'critical', 'fatal'],
        led_color_options: ['green', 'red', 'yellow', 'blue', 'white', 'off'],
        summary: {
          alert_rules: alertRulesResult.rows.length,
          active_alert_rules: alertRulesResult.rows.filter((row) => row.is_active).length,
          led_rules: ledRulesResult.rows.length,
          active_led_rules: ledRulesResult.rows.filter((row) => row.is_active).length,
          voice_prompts: voicePromptsResult.rows.length,
          active_voice_prompts: voicePromptsResult.rows.filter((row) => row.is_active).length,
        },
      },
    });
  } catch (error) {
    console.error('Get configuration rules data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load configuration rules data' });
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

    const existing = existingResult.rows[0];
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
        cooldown_seconds ?? existing.cooldown_seconds ?? 60,
        toRoleArrayLiteral(notify_roles || existing.notify_roles || []),
        typeof is_active === 'boolean' ? is_active : existing.is_active,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'alert_rule',
      entityId: id,
      oldValues: existing,
      newValues: result.rows[0],
      notes: 'Updated alert rule configuration from configuration rules page',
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

    const existing = existingResult.rows[0];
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
        led_color || existing.led_color,
        blink_pattern || existing.blink_pattern || 'solid',
        duration_ms ?? existing.duration_ms ?? null,
        priority ?? existing.priority ?? 5,
        typeof is_active === 'boolean' ? is_active : existing.is_active,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'led_rule',
      entityId: id,
      oldValues: existing,
      newValues: result.rows[0],
      notes: 'Updated LED rule configuration from configuration rules page',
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

    const existing = existingResult.rows[0];
    const result = await db.query(
      `UPDATE voice_prompts
       SET language = $1,
           text_template = $2,
           audio_url = $3,
           is_active = $4
       WHERE id = $5
       RETURNING *`,
      [
        language || existing.language || 'en',
        text_template || existing.text_template,
        audio_url || null,
        typeof is_active === 'boolean' ? is_active : existing.is_active,
        id,
      ]
    );

    await createAuditLog({
      userId: req.user?.id,
      action: 'config_change',
      entityType: 'voice_prompt',
      entityId: id,
      oldValues: existing,
      newValues: result.rows[0],
      notes: 'Updated voice prompt configuration from configuration rules page',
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
  getConfigurationRulesData,
  updateAlertRule,
  updateLedRule,
  updateVoicePrompt,
};
