const db = require('../config/config');

const sanitizeSteps = (steps = []) =>
  steps
    .map((step, index) => ({
      step_no: index + 1,
      step_name: step.step_name?.trim() || `Step ${index + 1}`,
      instruction_text: step.instruction_text?.trim() || '',
      instruction_image: step.instruction_image || '',
      instruction_video: step.instruction_video || '',
      part_id: step.part_id || null,
      variant_id: step.variant_id || null,
      bom_line_id: step.bom_line_id || null,
      slot_id: step.slot_id || null,
      expected_quantity: Number(step.expected_quantity || 1),
      expected_weight_g: step.expected_weight_g || null,
      weight_tolerance_pct: Number(step.weight_tolerance_pct || 5),
      expected_rfid: step.expected_rfid || '',
      led_color: step.led_color || 'green',
      led_blink_pattern: step.led_blink_pattern || 'solid',
      display_text: step.display_text?.trim() || null,
      voice_prompt: step.voice_prompt?.trim() || null,
      timeout_seconds: Number(step.timeout_seconds || 60),
      is_critical: step.is_critical ?? false,
      allow_override: step.allow_override ?? true,
      notes: step.notes?.trim() || null,
    }))
    .filter((step) => step.part_id && step.instruction_text);

const repairSequenceStepsIfMissing = async (client, sequenceId) => {
  const existingStepsResult = await client.query(
    `SELECT COUNT(*)::int AS step_count
     FROM assembly_steps
     WHERE sequence_id = $1`,
    [sequenceId]
  );

  if (Number(existingStepsResult.rows[0]?.step_count || 0) > 0) {
    return { repaired: false, inserted: 0 };
  }

  const sequenceResult = await client.query(
    `SELECT seq.id, seq.bom_id, seq.sequence_name
     FROM assembly_sequences seq
     WHERE seq.id = $1`,
    [sequenceId]
  );

  if (!sequenceResult.rows.length) {
    return { repaired: false, inserted: 0 };
  }

  const bomLinesResult = await client.query(
    `SELECT
        bli.id AS bom_line_id,
        bli.sequence_no,
        bli.part_id,
        bli.variant_id,
        bli.quantity,
        pm.part_name,
        pm.nominal_weight_g,
        pm.weight_tolerance_pct,
        pm.rfid_tag_default
     FROM bom_line_items bli
     JOIN parts_master pm ON pm.id = bli.part_id
     WHERE bli.bom_id = $1
     ORDER BY bli.sequence_no ASC`,
    [sequenceResult.rows[0].bom_id]
  );

  if (!bomLinesResult.rows.length) {
    return { repaired: false, inserted: 0 };
  }

  for (const [index, line] of bomLinesResult.rows.entries()) {
    await client.query(
      `INSERT INTO assembly_steps
        (sequence_id, step_no, step_name, instruction_text, part_id, variant_id, bom_line_id, slot_id,
         expected_quantity, expected_weight_g, weight_tolerance_pct, expected_rfid, led_color,
         led_blink_pattern, display_text, voice_prompt, timeout_seconds, is_critical, allow_override, notes, updated_at)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, NULL, $8, $9, $10, NULLIF($11, ''), 'green',
         'solid', $12, NULL, 60, FALSE, TRUE, $13, NOW())`,
      [
        sequenceId,
        index + 1,
        `${line.part_name} Step`,
        `Pick ${Number(line.quantity || 1)} of ${line.part_name}`,
        line.part_id,
        line.variant_id || null,
        line.bom_line_id,
        Number(line.quantity || 1),
        line.nominal_weight_g || null,
        Number(line.weight_tolerance_pct || 5),
        line.rfid_tag_default || '',
        `Pick ${Number(line.quantity || 1)} x ${line.part_name}`,
        'Auto-repaired from BOM line items because the sequence had no persisted steps',
      ]
    );
  }

  await client.query(
    `UPDATE assembly_sequences
     SET total_steps = $2,
         updated_at = NOW()
     WHERE id = $1`,
    [sequenceId, bomLinesResult.rows.length]
  );

  return { repaired: true, inserted: bomLinesResult.rows.length };
};

const buildSequences = (sequenceRows, stepRows) =>
  sequenceRows.map((row) => ({
    id: row.id,
    bom_id: row.bom_id,
    station_id: row.station_id,
    sequence_name: row.sequence_name,
    version: row.version,
    total_steps: row.total_steps,
    estimated_cycle_time_sec: row.estimated_cycle_time_sec,
    is_active: row.is_active,
    created_by: row.created_by,
    approved_by: row.approved_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    bom: {
      bom_code: row.bom_code,
      bom_version: row.bom_version,
      workflow_state: row.bom_workflow_state,
      product_name: row.product_name,
      variant_name: row.variant_name,
    },
    station: {
      code: row.station_code,
      name: row.station_name,
      line_name: row.line_name,
    },
    created_by_name: row.created_by_name,
    steps: stepRows
      .filter((step) => step.sequence_id === row.id)
      .map((step) => ({
        id: step.id,
        step_no: step.step_no,
        step_name: step.step_name,
        instruction_text: step.instruction_text,
        instruction_image: step.instruction_image,
        instruction_video: step.instruction_video,
        part_id: step.part_id,
        variant_id: step.variant_id,
        bom_line_id: step.bom_line_id,
        slot_id: step.slot_id,
        expected_quantity: step.expected_quantity,
        expected_weight_g: step.expected_weight_g,
        weight_tolerance_pct: step.weight_tolerance_pct,
        expected_rfid: step.expected_rfid,
        led_color: step.led_color,
        led_blink_pattern: step.led_blink_pattern,
        display_text: step.display_text,
        voice_prompt: step.voice_prompt,
        timeout_seconds: step.timeout_seconds,
        is_critical: step.is_critical,
        allow_override: step.allow_override,
        notes: step.notes,
        part_number: step.part_number,
        part_name: step.part_name,
        variant_code: step.part_variant_code,
        variant_name: step.part_variant_name,
        slot_code: step.slot_code,
        slot_label: step.slot_label,
        pallet_code: step.pallet_code,
        trolley_code: step.trolley_code,
      })),
  }));

const getAssemblySequenceData = async (_req, res) => {
  try {
    const [stationsResult, slotsResult, partsResult, bomHeadersResult, bomLineItemsResult, sequenceResult, stepsResult] = await Promise.all([
      db.query(
        `SELECT s.id, s.code, s.name, pl.name AS line_name
         FROM stations s
         JOIN production_lines pl ON pl.id = s.line_id
         WHERE s.is_active = TRUE
         ORDER BY pl.name ASC, s.name ASC`
      ),
      db.query(
        `SELECT ps.id, ps.slot_code, ps.slot_label, ps.slot_position, p.pallet_code, t.code AS trolley_code,
                s.id AS station_id, s.name AS station_name
         FROM pallet_slots ps
         JOIN pallets p ON p.id = ps.pallet_id
         JOIN trolleys t ON t.id = p.trolley_id
         LEFT JOIN stations s ON s.id = t.station_id
         WHERE ps.is_active = TRUE
         ORDER BY t.code ASC, p.position ASC, ps.slot_position ASC`
      ),
      db.query(
        `SELECT pm.id, pm.part_number, pm.part_name, pm.nominal_weight_g, pm.weight_tolerance_pct, pm.rfid_tag_default,
                pv.id AS variant_id, pv.variant_code, pv.variant_name
         FROM parts_master pm
         LEFT JOIN part_variants pv ON pv.part_id = pm.id
         WHERE pm.is_active = TRUE
         ORDER BY pm.part_name ASC, pv.variant_code ASC`
      ),
      db.query(
        `SELECT bh.id, bh.bom_code, bh.version, p.product_name, pv.variant_name,
                COALESCE(workflow.workflow_state, CASE WHEN bh.approved_at IS NOT NULL THEN 'approved' ELSE 'draft' END) AS workflow_state
         FROM bom_headers bh
         JOIN products p ON p.id = bh.product_id
         LEFT JOIN product_variants pv ON pv.id = bh.variant_id
         LEFT JOIN LATERAL (
           SELECT COALESCE(al.new_values->>'workflow_state', CASE WHEN al.new_values->>'decision' IS NOT NULL THEN al.new_values->>'decision' END) AS workflow_state
           FROM audit_logs al
           WHERE al.entity_type = 'bom_headers' AND al.entity_id = bh.id
           ORDER BY al.created_at DESC
           LIMIT 1
         ) workflow ON TRUE
         WHERE bh.is_active = TRUE
         ORDER BY bh.created_at DESC`
      ),
      db.query(
        `SELECT bli.id, bli.bom_id, bli.sequence_no, bli.part_id, bli.variant_id, bli.quantity, bli.is_critical,
                pm.part_number, pm.part_name, pv.variant_code, pv.variant_name
         FROM bom_line_items bli
         JOIN parts_master pm ON pm.id = bli.part_id
         LEFT JOIN part_variants pv ON pv.id = bli.variant_id
         ORDER BY bli.sequence_no ASC`
      ),
      db.query(
        `SELECT seq.id, seq.bom_id, seq.station_id, seq.sequence_name, seq.version, seq.total_steps, seq.estimated_cycle_time_sec,
                seq.is_active, seq.created_by, seq.approved_by, seq.created_at, seq.updated_at,
                bh.bom_code, bh.version AS bom_version, p.product_name, pv.variant_name,
                st.code AS station_code, st.name AS station_name, pl.name AS line_name,
                creator.full_name AS created_by_name,
                COALESCE(workflow.workflow_state, CASE WHEN bh.approved_at IS NOT NULL THEN 'approved' ELSE 'draft' END) AS bom_workflow_state
         FROM assembly_sequences seq
         JOIN bom_headers bh ON bh.id = seq.bom_id
         JOIN products p ON p.id = bh.product_id
         LEFT JOIN product_variants pv ON pv.id = bh.variant_id
         JOIN stations st ON st.id = seq.station_id
         JOIN production_lines pl ON pl.id = st.line_id
         LEFT JOIN users creator ON creator.id = seq.created_by
         LEFT JOIN LATERAL (
           SELECT COALESCE(al.new_values->>'workflow_state', CASE WHEN al.new_values->>'decision' IS NOT NULL THEN al.new_values->>'decision' END) AS workflow_state
           FROM audit_logs al
           WHERE al.entity_type = 'bom_headers' AND al.entity_id = bh.id
           ORDER BY al.created_at DESC
           LIMIT 1
         ) workflow ON TRUE
         ORDER BY seq.created_at DESC`
      ),
      db.query(
        `SELECT ast.id, ast.sequence_id, ast.step_no, ast.step_name, ast.instruction_text, ast.instruction_image,
                ast.instruction_video, ast.part_id, ast.variant_id, ast.bom_line_id, ast.slot_id, ast.expected_quantity,
                ast.expected_weight_g, ast.weight_tolerance_pct, ast.expected_rfid, ast.led_color, ast.led_blink_pattern,
                ast.display_text, ast.voice_prompt, ast.timeout_seconds, ast.is_critical, ast.allow_override, ast.notes,
                pm.part_number, pm.part_name, pv.variant_code AS part_variant_code, pv.variant_name AS part_variant_name,
                ps.slot_code, ps.slot_label, p.pallet_code, t.code AS trolley_code
         FROM assembly_steps ast
         JOIN parts_master pm ON pm.id = ast.part_id
         LEFT JOIN part_variants pv ON pv.id = ast.variant_id
         LEFT JOIN pallet_slots ps ON ps.id = ast.slot_id
         LEFT JOIN pallets p ON p.id = ps.pallet_id
         LEFT JOIN trolleys t ON t.id = p.trolley_id
         ORDER BY ast.sequence_id, ast.step_no ASC`
      ),
    ]);

    const parts = [];
    const partMap = new Map();

    partsResult.rows.forEach((row) => {
      if (!partMap.has(row.id)) {
        partMap.set(row.id, {
          id: row.id,
          part_number: row.part_number,
          part_name: row.part_name,
          nominal_weight_g: row.nominal_weight_g,
          weight_tolerance_pct: row.weight_tolerance_pct,
          rfid_tag_default: row.rfid_tag_default,
          variants: [],
        });
      }

      if (row.variant_id) {
        partMap.get(row.id).variants.push({
          id: row.variant_id,
          variant_code: row.variant_code,
          variant_name: row.variant_name,
        });
      }
    });

    partMap.forEach((value) => parts.push(value));

    const bomLineItemsByBom = bomLineItemsResult.rows.reduce((acc, row) => {
      if (!acc[row.bom_id]) acc[row.bom_id] = [];
      acc[row.bom_id].push(row);
      return acc;
    }, {});

    const boms = bomHeadersResult.rows.map((row) => ({
      ...row,
      line_items: bomLineItemsByBom[row.id] || [],
    }));

    const sequences = buildSequences(sequenceResult.rows, stepsResult.rows);

    res.json({
      success: true,
      data: {
        summary: {
          total_sequences: sequences.length,
          active_sequences: sequences.filter((sequence) => sequence.is_active).length,
          approved_boms: boms.filter((bom) => bom.workflow_state === 'approved').length,
          mapped_slots: slotsResult.rows.length,
        },
        stations: stationsResult.rows,
        slots: slotsResult.rows,
        parts,
        boms,
        sequences,
        led_colors: ['green', 'red', 'yellow', 'blue', 'white', 'off'],
        blink_patterns: ['solid', 'slow_blink', 'fast_blink', 'pulse'],
      },
    });
  } catch (error) {
    console.error('Get assembly sequence data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load assembly sequence data' });
  }
};

const createSequence = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const {
      bom_id,
      station_id,
      sequence_name,
      version = '1.0',
      estimated_cycle_time_sec,
      is_active = true,
      steps = [],
    } = req.body;

    if (!bom_id || !station_id || !sequence_name || !steps.length) {
      return res.status(400).json({ success: false, message: 'BOM, station, sequence name, and at least one step are required' });
    }

    const validSteps = sanitizeSteps(steps);

    if (!validSteps.length) {
      return res.status(400).json({
        success: false,
        message: 'At least one valid step is required. Each step must include a part and instruction text.',
      });
    }

    await client.query('BEGIN');

    const sequenceResult = await client.query(
      `INSERT INTO assembly_sequences
       (bom_id, station_id, sequence_name, version, total_steps, estimated_cycle_time_sec, is_active, created_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       RETURNING *`,
      [bom_id, station_id, sequence_name.trim(), version.trim(), validSteps.length, estimated_cycle_time_sec || null, is_active, req.user?.id || null]
    );

    for (const step of validSteps) {
      await client.query(
        `INSERT INTO assembly_steps
          (sequence_id, step_no, step_name, instruction_text, instruction_image, instruction_video, part_id, variant_id,
           bom_line_id, slot_id, expected_quantity, expected_weight_g, weight_tolerance_pct, expected_rfid, led_color,
           led_blink_pattern, display_text, voice_prompt, timeout_seconds, is_critical, allow_override, notes, updated_at)
         VALUES
          ($1, $2, $3, $4, NULLIF($5, ''), NULLIF($6, ''), $7, $8, $9, $10, $11, $12, $13, NULLIF($14, ''), $15,
           $16, $17, $18, $19, $20, $21, $22, NOW())`,
        [
          sequenceResult.rows[0].id,
          step.step_no,
          step.step_name,
          step.instruction_text,
          step.instruction_image || '',
          step.instruction_video || '',
          step.part_id,
          step.variant_id || null,
          step.bom_line_id || null,
          step.slot_id,
          step.expected_quantity || 1,
          step.expected_weight_g || null,
          step.weight_tolerance_pct || 5,
          step.expected_rfid || '',
          step.led_color || 'green',
          step.led_blink_pattern || 'solid',
          step.display_text?.trim() || null,
          step.voice_prompt?.trim() || null,
          step.timeout_seconds || 60,
          step.is_critical ?? false,
          step.allow_override ?? true,
          step.notes?.trim() || null,
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: sequenceResult.rows[0], message: 'Assembly sequence created successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create assembly sequence error:', error);
    res.status(500).json({ success: false, message: 'Failed to create assembly sequence' });
  } finally {
    client.release();
  }
};

const updateSequence = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const {
      bom_id,
      station_id,
      sequence_name,
      version = '1.0',
      estimated_cycle_time_sec,
      is_active = true,
      steps = [],
    } = req.body;

    if (!bom_id || !station_id || !sequence_name || !steps.length) {
      return res.status(400).json({ success: false, message: 'BOM, station, sequence name, and at least one step are required' });
    }

    const validSteps = sanitizeSteps(steps);

    if (!validSteps.length) {
      return res.status(400).json({
        success: false,
        message: 'At least one valid step is required. Each step must include a part and instruction text.',
      });
    }

    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM assembly_sequences WHERE id = $1', [id]);

    if (!existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Assembly sequence not found' });
    }

    const sequenceResult = await client.query(
      `UPDATE assembly_sequences
       SET bom_id = $1,
           station_id = $2,
           sequence_name = $3,
           version = $4,
           total_steps = $5,
           estimated_cycle_time_sec = $6,
           is_active = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [bom_id, station_id, sequence_name.trim(), version.trim(), validSteps.length, estimated_cycle_time_sec || null, is_active, id]
    );

    await client.query('DELETE FROM assembly_steps WHERE sequence_id = $1', [id]);

    for (const step of validSteps) {
      await client.query(
        `INSERT INTO assembly_steps
          (sequence_id, step_no, step_name, instruction_text, instruction_image, instruction_video, part_id, variant_id,
           bom_line_id, slot_id, expected_quantity, expected_weight_g, weight_tolerance_pct, expected_rfid, led_color,
           led_blink_pattern, display_text, voice_prompt, timeout_seconds, is_critical, allow_override, notes, updated_at)
         VALUES
          ($1, $2, $3, $4, NULLIF($5, ''), NULLIF($6, ''), $7, $8, $9, $10, $11, $12, $13, NULLIF($14, ''), $15,
           $16, $17, $18, $19, $20, $21, $22, NOW())`,
        [
          id,
          step.step_no,
          step.step_name,
          step.instruction_text,
          step.instruction_image || '',
          step.instruction_video || '',
          step.part_id,
          step.variant_id || null,
          step.bom_line_id || null,
          step.slot_id,
          step.expected_quantity || 1,
          step.expected_weight_g || null,
          step.weight_tolerance_pct || 5,
          step.expected_rfid || '',
          step.led_color || 'green',
          step.led_blink_pattern || 'solid',
          step.display_text?.trim() || null,
          step.voice_prompt?.trim() || null,
          step.timeout_seconds || 60,
          step.is_critical ?? false,
          step.allow_override ?? true,
          step.notes?.trim() || null,
        ]
      );
    }

    await client.query('COMMIT');

    res.json({ success: true, data: sequenceResult.rows[0], message: 'Assembly sequence updated successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update assembly sequence error:', error);
    res.status(500).json({ success: false, message: 'Failed to update assembly sequence' });
  } finally {
    client.release();
  }
};

const testRunSequence = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;

    const sequenceResult = await client.query(
      `SELECT id, sequence_name, total_steps
       FROM assembly_sequences
       WHERE id = $1`,
      [id]
    );

    if (!sequenceResult.rows.length) {
      return res.status(404).json({ success: false, message: 'Assembly sequence not found' });
    }

    await repairSequenceStepsIfMissing(client, id);

    const sequenceCheck = await client.query(
      `SELECT ast.id, ast.step_no, ast.step_name, ast.part_id, ast.slot_id, ast.expected_quantity,
              pm.part_name, pm.part_number,
              ps.slot_code, ps.slot_label,
              latest_map.part_id AS mapped_part_id,
              mapped_part.part_name AS mapped_part_name,
              latest_map.quantity AS mapped_quantity
       FROM assembly_steps ast
       JOIN parts_master pm ON pm.id = ast.part_id
       LEFT JOIN pallet_slots ps ON ps.id = ast.slot_id
       LEFT JOIN LATERAL (
         SELECT spm.part_id, spm.quantity
         FROM slot_part_mappings spm
         WHERE spm.slot_id = ast.slot_id AND (spm.valid_until IS NULL OR spm.valid_until > NOW())
         ORDER BY spm.created_at DESC
         LIMIT 1
       ) latest_map ON TRUE
       LEFT JOIN parts_master mapped_part ON mapped_part.id = latest_map.part_id
       WHERE ast.sequence_id = $1
      ORDER BY ast.step_no ASC`,
      [id]
    );

    if (!sequenceCheck.rows.length) {
      return res.status(409).json({
        success: false,
        message: 'Assembly sequence exists but has no persisted steps. Please edit the sequence and save it again.',
      });
    }

    const validations = sequenceCheck.rows.map((row) => {
      const partMatches = !row.mapped_part_id || row.mapped_part_id === row.part_id;
      const quantityMatches = !row.mapped_quantity || Number(row.mapped_quantity) >= Number(row.expected_quantity || 1);

      return {
        step_id: row.id,
        step_no: row.step_no,
        step_name: row.step_name,
        slot_code: row.slot_code,
        expected_part: `${row.part_number} - ${row.part_name}`,
        mapped_part: row.mapped_part_name || 'No active slot mapping',
        status: partMatches && quantityMatches ? 'pass' : 'warning',
        message: partMatches
          ? quantityMatches
            ? 'Slot mapping and quantity check passed'
            : 'Slot part matches, but mapped quantity is lower than expected'
          : 'Mapped slot part does not match the step part',
      };
    });

    res.json({
      success: true,
      data: {
        overall_status: validations.every((item) => item.status === 'pass') ? 'pass' : 'warning',
        total_checks: validations.length,
        warnings: validations.filter((item) => item.status !== 'pass').length,
        validations,
      },
      message: 'Sequence validation completed successfully',
    });
  } catch (error) {
    console.error('Test run assembly sequence error:', error);
    res.status(500).json({ success: false, message: 'Failed to validate assembly sequence' });
  } finally {
    client.release();
  }
};

module.exports = {
  getAssemblySequenceData,
  createSequence,
  updateSequence,
  testRunSequence,
};
