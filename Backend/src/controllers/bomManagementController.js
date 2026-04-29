const db = require('../config/config');

const mapBomRows = (bomRows, lineItemRows) => {
  const lineItemsByBom = lineItemRows.reduce((acc, row) => {
    if (!acc[row.bom_id]) acc[row.bom_id] = [];
    acc[row.bom_id].push({
      id: row.id,
      sequence_no: row.sequence_no,
      part_id: row.part_id,
      part_number: row.part_number,
      part_name: row.part_name,
      variant_id: row.variant_id,
      variant_code: row.part_variant_code,
      variant_name: row.part_variant_name,
      quantity: row.quantity,
      is_critical: row.is_critical,
      notes: row.notes,
    });
    return acc;
  }, {});

  return bomRows.map((row) => ({
    id: row.id,
    product_id: row.product_id,
    variant_id: row.variant_id,
    bom_code: row.bom_code,
    version: row.version,
    description: row.description,
    is_active: row.is_active,
    effective_from: row.effective_from,
    effective_until: row.effective_until,
    approved_by: row.approved_by,
    approved_at: row.approved_at,
    created_by: row.created_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    product: {
      id: row.product_id,
      product_number: row.product_number,
      product_name: row.product_name,
      category: row.product_category,
      image_url: row.product_image_url,
    },
    product_variant: row.variant_id
      ? {
          id: row.variant_id,
          variant_code: row.product_variant_code,
          variant_name: row.product_variant_name,
        }
      : null,
    created_by_name: row.created_by_name,
    approved_by_name: row.approved_by_name,
    workflow_state: row.workflow_state,
    workflow_comment: row.workflow_comment,
    workflow_updated_at: row.workflow_updated_at,
    line_items: lineItemsByBom[row.id] || [],
  }));
};

const buildBomSummary = (boms) => ({
  total_boms: boms.length,
  approved_boms: boms.filter((bom) => bom.workflow_state === 'approved').length,
  pending_boms: boms.filter((bom) => bom.workflow_state === 'pending_approval').length,
  rejected_boms: boms.filter((bom) => bom.workflow_state === 'rejected').length,
  active_boms: boms.filter((bom) => bom.is_active).length,
});

const getProductsWithVariants = async () => {
  const result = await db.query(
    `SELECT p.id, p.product_number, p.product_name, p.description, p.category, p.image_url, p.is_active,
            pv.id AS variant_id, pv.variant_code, pv.variant_name, pv.description AS variant_description,
            pv.attributes, pv.is_active AS variant_is_active
     FROM products p
     LEFT JOIN product_variants pv ON pv.product_id = p.id
     ORDER BY p.product_name ASC, pv.variant_code ASC`
  );

  const products = new Map();

  result.rows.forEach((row) => {
    if (!products.has(row.id)) {
      products.set(row.id, {
        id: row.id,
        product_number: row.product_number,
        product_name: row.product_name,
        description: row.description,
        category: row.category,
        image_url: row.image_url,
        is_active: row.is_active,
        variants: [],
      });
    }

    if (row.variant_id) {
      products.get(row.id).variants.push({
        id: row.variant_id,
        variant_code: row.variant_code,
        variant_name: row.variant_name,
        description: row.variant_description,
        attributes: row.attributes,
        is_active: row.variant_is_active,
      });
    }
  });

  return Array.from(products.values());
};

const getPartsWithVariants = async () => {
  const result = await db.query(
    `SELECT pm.id, pm.part_number, pm.part_name, pm.category, pm.unit_of_measure, pm.nominal_weight_g,
            pv.id AS variant_id, pv.variant_code, pv.variant_name
     FROM parts_master pm
     LEFT JOIN part_variants pv ON pv.part_id = pm.id
     WHERE pm.is_active = TRUE
     ORDER BY pm.part_name ASC, pv.variant_code ASC`
  );

  const parts = new Map();

  result.rows.forEach((row) => {
    if (!parts.has(row.id)) {
      parts.set(row.id, {
        id: row.id,
        part_number: row.part_number,
        part_name: row.part_name,
        category: row.category,
        unit_of_measure: row.unit_of_measure,
        nominal_weight_g: row.nominal_weight_g,
        variants: [],
      });
    }

    if (row.variant_id) {
      parts.get(row.id).variants.push({
        id: row.variant_id,
        variant_code: row.variant_code,
        variant_name: row.variant_name,
      });
    }
  });

  return Array.from(parts.values());
};

const getBomRows = async () =>
  db.query(
    `SELECT bh.id, bh.product_id, bh.variant_id, bh.bom_code, bh.version, bh.description, bh.is_active,
            bh.effective_from, bh.effective_until, bh.approved_by, bh.approved_at, bh.created_by,
            bh.created_at, bh.updated_at,
            p.product_number, p.product_name, p.category AS product_category, p.image_url AS product_image_url,
            pv.variant_code AS product_variant_code, pv.variant_name AS product_variant_name,
            creator.full_name AS created_by_name, approver.full_name AS approved_by_name,
            COALESCE(workflow.workflow_state, CASE WHEN bh.approved_at IS NOT NULL THEN 'approved' ELSE 'draft' END) AS workflow_state,
            workflow.workflow_comment,
            workflow.workflow_updated_at
     FROM bom_headers bh
     JOIN products p ON p.id = bh.product_id
     LEFT JOIN product_variants pv ON pv.id = bh.variant_id
     LEFT JOIN users creator ON creator.id = bh.created_by
     LEFT JOIN users approver ON approver.id = bh.approved_by
     LEFT JOIN LATERAL (
       SELECT
         COALESCE(al.new_values->>'workflow_state', CASE WHEN al.new_values->>'decision' IS NOT NULL THEN al.new_values->>'decision' END) AS workflow_state,
         COALESCE(al.new_values->>'comment', al.notes) AS workflow_comment,
         al.created_at AS workflow_updated_at
       FROM audit_logs al
       WHERE al.entity_type = 'bom_headers' AND al.entity_id = bh.id
       ORDER BY al.created_at DESC
       LIMIT 1
     ) workflow ON TRUE
     ORDER BY bh.created_at DESC`
  );

const getBomLineRows = async () =>
  db.query(
    `SELECT bli.id, bli.bom_id, bli.sequence_no, bli.part_id, bli.variant_id, bli.quantity, bli.is_critical, bli.notes,
            pm.part_number, pm.part_name,
            pv.variant_code AS part_variant_code, pv.variant_name AS part_variant_name
     FROM bom_line_items bli
     JOIN parts_master pm ON pm.id = bli.part_id
     LEFT JOIN part_variants pv ON pv.id = bli.variant_id
     ORDER BY bli.sequence_no ASC`
  );

const ensureProductAndVariant = async (client, payload, userId) => {
  let productId = payload.product_id;
  let variantId = payload.variant_id || null;

  if (!productId) {
    if (!payload.product_number || !payload.product_name) {
      throw new Error('Select an existing product or provide a product number and product name');
    }

    const productResult = await client.query(
      `INSERT INTO products (product_number, product_name, description, category, image_url, is_active, created_by, updated_at)
       VALUES ($1, $2, $3, $4, NULLIF($5, ''), TRUE, $6, NOW())
       RETURNING id`,
      [
        payload.product_number.trim(),
        payload.product_name.trim(),
        payload.product_description?.trim() || null,
        payload.product_category?.trim() || null,
        payload.product_image_url || '',
        userId || null,
      ]
    );

    productId = productResult.rows[0].id;
  }

  if (!variantId && payload.variant_code) {
    const variantResult = await client.query(
      `INSERT INTO product_variants (product_id, variant_code, variant_name, description, attributes, is_active)
       VALUES ($1, $2, $3, $4, $5::jsonb, TRUE)
       ON CONFLICT (product_id, variant_code)
       DO UPDATE SET
         variant_name = EXCLUDED.variant_name,
         description = EXCLUDED.description,
         attributes = EXCLUDED.attributes,
         is_active = TRUE
       RETURNING id`,
      [
        productId,
        payload.variant_code.trim(),
        payload.variant_name?.trim() || null,
        payload.variant_description?.trim() || null,
        JSON.stringify(payload.variant_attributes || {}),
      ]
    );

    variantId = variantResult.rows[0].id;
  }

  return { productId, variantId };
};

const insertBomAudit = async (client, req, bomId, workflowState, comment, oldValues = null, newValues = {}) => {
  await client.query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent, notes)
     VALUES ($1, 'update', 'bom_headers', $2, $3::jsonb, $4::jsonb, NULLIF($5, '')::inet, $6, $7)`,
    [
      req.user?.id || null,
      bomId,
      JSON.stringify(oldValues),
      JSON.stringify({ ...newValues, workflow_state: workflowState, comment: comment || null }),
      req.ip || '',
      req.get('user-agent') || null,
      comment || null,
    ]
  );
};

const notifyPlantManagers = async (client, bomId, bomCode, createdByName, message) => {
  const recipients = await client.query(
    `SELECT id
     FROM users
     WHERE role = 'plant_manager' AND status = 'active' AND deleted_at IS NULL`
  );

  for (const recipient of recipients.rows) {
    await client.query(
      `INSERT INTO notifications (recipient_id, title, message, type, entity_type, entity_id)
       VALUES ($1, $2, $3, 'workflow', 'bom_headers', $4)`,
      [recipient.id, `BOM ${bomCode} submitted`, message || `${bomCode} is ready for approval.`, bomId]
    );
  }
};

const getBomManagementData = async (_req, res) => {
  try {
    const [products, parts, bomRows, lineItemRows] = await Promise.all([
      getProductsWithVariants(),
      getPartsWithVariants(),
      getBomRows(),
      getBomLineRows(),
    ]);

    const boms = mapBomRows(bomRows.rows, lineItemRows.rows);

    res.json({
      success: true,
      data: {
        products,
        parts,
        boms,
        summary: buildBomSummary(boms),
      },
    });
  } catch (error) {
    console.error('Get BOM management data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load BOM management data' });
  }
};

const createBom = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const {
      bom_code,
      version = '1.0',
      description,
      is_active = true,
      effective_from,
      effective_until,
      line_items = [],
    } = req.body;

    if (!bom_code || !line_items.length) {
      return res.status(400).json({ success: false, message: 'BOM code and at least one line item are required' });
    }

    await client.query('BEGIN');

    const { productId, variantId } = await ensureProductAndVariant(client, req.body, req.user?.id);

    const bomResult = await client.query(
      `INSERT INTO bom_headers
        (product_id, variant_id, bom_code, version, description, is_active, effective_from, effective_until, created_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::date, CURRENT_DATE), NULLIF($8, '')::date, $9, NOW())
       RETURNING *`,
      [
        productId,
        variantId,
        bom_code.trim(),
        version.trim(),
        description?.trim() || null,
        is_active,
        effective_from || null,
        effective_until || '',
        req.user?.id || null,
      ]
    );

    for (const [index, item] of line_items.entries()) {
      if (!item.part_id) continue;

      await client.query(
        `INSERT INTO bom_line_items
          (bom_id, sequence_no, part_id, variant_id, quantity, is_critical, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          bomResult.rows[0].id,
          item.sequence_no || index + 1,
          item.part_id,
          item.variant_id || null,
          item.quantity || 1,
          item.is_critical ?? false,
          item.notes?.trim() || null,
        ]
      );
    }

    await insertBomAudit(client, req, bomResult.rows[0].id, 'draft', 'BOM created', null, {
      bom_code: bomResult.rows[0].bom_code,
    });

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: bomResult.rows[0], message: 'BOM created successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create BOM error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create BOM' });
  } finally {
    client.release();
  }
};

const updateBom = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const {
      bom_code,
      version = '1.0',
      description,
      is_active = true,
      effective_from,
      effective_until,
      line_items = [],
    } = req.body;

    if (!bom_code || !line_items.length) {
      return res.status(400).json({ success: false, message: 'BOM code and at least one line item are required' });
    }

    await client.query('BEGIN');

    const existing = await client.query('SELECT * FROM bom_headers WHERE id = $1', [id]);

    if (!existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'BOM not found' });
    }

    const { productId, variantId } = await ensureProductAndVariant(client, req.body, req.user?.id);

    const bomResult = await client.query(
      `UPDATE bom_headers
       SET product_id = $1,
           variant_id = $2,
           bom_code = $3,
           version = $4,
           description = $5,
           is_active = $6,
           effective_from = COALESCE($7::date, CURRENT_DATE),
           effective_until = NULLIF($8, '')::date,
           approved_by = NULL,
           approved_at = NULL,
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        productId,
        variantId,
        bom_code.trim(),
        version.trim(),
        description?.trim() || null,
        is_active,
        effective_from || null,
        effective_until || '',
        id,
      ]
    );

    await client.query('DELETE FROM bom_line_items WHERE bom_id = $1', [id]);

    for (const [index, item] of line_items.entries()) {
      if (!item.part_id) continue;

      await client.query(
        `INSERT INTO bom_line_items
          (bom_id, sequence_no, part_id, variant_id, quantity, is_critical, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          item.sequence_no || index + 1,
          item.part_id,
          item.variant_id || null,
          item.quantity || 1,
          item.is_critical ?? false,
          item.notes?.trim() || null,
        ]
      );
    }

    await insertBomAudit(client, req, id, 'draft', 'BOM updated and approval reset', existing.rows[0], {
      bom_code: bomResult.rows[0].bom_code,
    });

    await client.query('COMMIT');

    res.json({ success: true, data: bomResult.rows[0], message: 'BOM updated successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update BOM error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update BOM' });
  } finally {
    client.release();
  }
};

const submitBomForApproval = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const { comment } = req.body;

    await client.query('BEGIN');

    const existing = await client.query(
      `SELECT bh.id, bh.bom_code, bh.created_by, creator.full_name AS created_by_name
       FROM bom_headers bh
       LEFT JOIN users creator ON creator.id = bh.created_by
       WHERE bh.id = $1`,
      [id]
    );

    if (!existing.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'BOM not found' });
    }

    await insertBomAudit(client, req, id, 'pending_approval', comment || 'Submitted for approval', null, {
      decision: 'submitted',
    });

    await notifyPlantManagers(
      client,
      id,
      existing.rows[0].bom_code,
      existing.rows[0].created_by_name,
      `${existing.rows[0].bom_code} was submitted by ${existing.rows[0].created_by_name || 'the production engineer'}.`
    );

    await client.query('COMMIT');

    res.json({ success: true, message: 'BOM submitted for approval successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Submit BOM error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit BOM for approval' });
  } finally {
    client.release();
  }
};

module.exports = {
  getBomManagementData,
  createBom,
  updateBom,
  submitBomForApproval,
};
