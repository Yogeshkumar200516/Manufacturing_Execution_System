const db = require('../config/config');

const mapPartRows = (rows) => {
  const parts = new Map();

  rows.forEach((row) => {
    if (!parts.has(row.id)) {
      parts.set(row.id, {
        id: row.id,
        part_number: row.part_number,
        part_name: row.part_name,
        description: row.description,
        category: row.category,
        sub_category: row.sub_category,
        unit_of_measure: row.unit_of_measure,
        nominal_weight_g: row.nominal_weight_g,
        weight_tolerance_pct: row.weight_tolerance_pct,
        rfid_tag_default: row.rfid_tag_default,
        barcode: row.barcode,
        image_url: row.image_url,
        cad_reference: row.cad_reference,
        hazardous: row.hazardous,
        is_active: row.is_active,
        metadata: row.metadata,
        created_at: row.created_at,
        updated_at: row.updated_at,
        variants: [],
      });
    }

    if (row.variant_id) {
      parts.get(row.id).variants.push({
        id: row.variant_id,
        variant_code: row.variant_code,
        variant_name: row.variant_name,
        attributes: row.attributes,
        nominal_weight_g: row.variant_nominal_weight_g,
        rfid_tag: row.variant_rfid_tag,
        barcode: row.variant_barcode,
        is_active: row.variant_is_active,
      });
    }
  });

  return Array.from(parts.values());
};

const getParts = async (_req, res) => {
  try {
    const [partsResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT pm.id, pm.part_number, pm.part_name, pm.description, pm.category, pm.sub_category,
                pm.unit_of_measure, pm.nominal_weight_g, pm.weight_tolerance_pct, pm.rfid_tag_default,
                pm.barcode, pm.image_url, pm.cad_reference, pm.hazardous, pm.is_active, pm.metadata,
                pm.created_at, pm.updated_at,
                pv.id AS variant_id, pv.variant_code, pv.variant_name, pv.attributes,
                pv.nominal_weight_g AS variant_nominal_weight_g, pv.rfid_tag AS variant_rfid_tag,
                pv.barcode AS variant_barcode, pv.is_active AS variant_is_active
         FROM parts_master pm
         LEFT JOIN part_variants pv ON pv.part_id = pm.id
         ORDER BY pm.created_at DESC, pv.created_at ASC`
      ),
      db.query(
        `SELECT
            COUNT(*) AS total_parts,
            COUNT(*) FILTER (WHERE is_active = TRUE) AS active_parts,
            COUNT(*) FILTER (WHERE hazardous = TRUE) AS hazardous_parts,
            (SELECT COUNT(*) FROM part_variants) AS total_variants
         FROM parts_master`
      ),
    ]);

    res.json({
      success: true,
      data: {
        parts: mapPartRows(partsResult.rows),
        summary: summaryResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Get parts error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch parts' });
  }
};

const createPart = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const {
      part_number,
      part_name,
      description,
      category,
      sub_category,
      unit_of_measure = 'pcs',
      nominal_weight_g,
      weight_tolerance_pct = 5,
      rfid_tag_default,
      barcode,
      image_url,
      cad_reference,
      hazardous = false,
      is_active = true,
      metadata = {},
      variants = [],
    } = req.body;

    if (!part_number || !part_name) {
      return res.status(400).json({ success: false, message: 'Part number and part name are required' });
    }

    await client.query('BEGIN');

    const partResult = await client.query(
      `INSERT INTO parts_master
        (part_number, part_name, description, category, sub_category, unit_of_measure, nominal_weight_g,
         weight_tolerance_pct, rfid_tag_default, barcode, image_url, cad_reference, hazardous, is_active, metadata, created_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULLIF($9, ''), NULLIF($10, ''), NULLIF($11, ''), NULLIF($12, ''), $13, $14, $15::jsonb, $16, NOW())
       RETURNING *`,
      [
        part_number.trim(),
        part_name.trim(),
        description?.trim() || null,
        category?.trim() || null,
        sub_category?.trim() || null,
        unit_of_measure.trim(),
        nominal_weight_g || null,
        weight_tolerance_pct || 5,
        rfid_tag_default || '',
        barcode || '',
        image_url || '',
        cad_reference || '',
        hazardous,
        is_active,
        JSON.stringify(metadata),
        req.user?.id || null,
      ]
    );

    for (const variant of variants) {
      if (!variant.variant_code) continue;

      await client.query(
        `INSERT INTO part_variants
          (part_id, variant_code, variant_name, attributes, nominal_weight_g, rfid_tag, barcode, is_active)
         VALUES ($1, $2, $3, $4::jsonb, $5, NULLIF($6, ''), NULLIF($7, ''), $8)`,
        [
          partResult.rows[0].id,
          variant.variant_code.trim(),
          variant.variant_name?.trim() || null,
          JSON.stringify(variant.attributes || {}),
          variant.nominal_weight_g || null,
          variant.rfid_tag || '',
          variant.barcode || '',
          variant.is_active ?? true,
        ]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: partResult.rows[0], message: 'Part created successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create part error:', error);
    res.status(500).json({ success: false, message: 'Failed to create part' });
  } finally {
    client.release();
  }
};

const updatePart = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const {
      part_number,
      part_name,
      description,
      category,
      sub_category,
      unit_of_measure = 'pcs',
      nominal_weight_g,
      weight_tolerance_pct = 5,
      rfid_tag_default,
      barcode,
      image_url,
      cad_reference,
      hazardous = false,
      is_active = true,
      metadata = {},
      variants = [],
    } = req.body;

    if (!part_number || !part_name) {
      return res.status(400).json({ success: false, message: 'Part number and part name are required' });
    }

    await client.query('BEGIN');

    const partResult = await client.query(
      `UPDATE parts_master
       SET part_number = $1,
           part_name = $2,
           description = $3,
           category = $4,
           sub_category = $5,
           unit_of_measure = $6,
           nominal_weight_g = $7,
           weight_tolerance_pct = $8,
           rfid_tag_default = NULLIF($9, ''),
           barcode = NULLIF($10, ''),
           image_url = NULLIF($11, ''),
           cad_reference = NULLIF($12, ''),
           hazardous = $13,
           is_active = $14,
           metadata = $15::jsonb,
           updated_at = NOW()
       WHERE id = $16
       RETURNING *`,
      [
        part_number.trim(),
        part_name.trim(),
        description?.trim() || null,
        category?.trim() || null,
        sub_category?.trim() || null,
        unit_of_measure.trim(),
        nominal_weight_g || null,
        weight_tolerance_pct || 5,
        rfid_tag_default || '',
        barcode || '',
        image_url || '',
        cad_reference || '',
        hazardous,
        is_active,
        JSON.stringify(metadata),
        id,
      ]
    );

    if (!partResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Part not found' });
    }

    await client.query('DELETE FROM part_variants WHERE part_id = $1', [id]);

    for (const variant of variants) {
      if (!variant.variant_code) continue;

      await client.query(
        `INSERT INTO part_variants
          (part_id, variant_code, variant_name, attributes, nominal_weight_g, rfid_tag, barcode, is_active)
         VALUES ($1, $2, $3, $4::jsonb, $5, NULLIF($6, ''), NULLIF($7, ''), $8)`,
        [
          id,
          variant.variant_code.trim(),
          variant.variant_name?.trim() || null,
          JSON.stringify(variant.attributes || {}),
          variant.nominal_weight_g || null,
          variant.rfid_tag || '',
          variant.barcode || '',
          variant.is_active ?? true,
        ]
      );
    }

    await client.query('COMMIT');

    res.json({ success: true, data: partResult.rows[0], message: 'Part updated successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update part error:', error);
    res.status(500).json({ success: false, message: 'Failed to update part' });
  } finally {
    client.release();
  }
};

const updatePartStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    const result = await db.query(
      `UPDATE parts_master
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [is_active, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Part not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Part status updated successfully' });
  } catch (error) {
    console.error('Update part status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update part status' });
  }
};

module.exports = {
  getParts,
  createPart,
  updatePart,
  updatePartStatus,
};
