const db = require('../config/config');

const mapApprovalBoms = (rows, lineItemRows) => {
  const lineItemsByBom = lineItemRows.reduce((acc, row) => {
    if (!acc[row.bom_id]) acc[row.bom_id] = [];
    acc[row.bom_id].push(row);
    return acc;
  }, {});

  return rows.map((row) => ({
    id: row.id,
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
    product_name: row.product_name,
    product_number: row.product_number,
    product_category: row.product_category,
    variant_name: row.variant_name,
    variant_code: row.variant_code,
    created_by_name: row.created_by_name,
    approved_by_name: row.approved_by_name,
    workflow_state: row.workflow_state,
    workflow_comment: row.workflow_comment,
    workflow_updated_at: row.workflow_updated_at,
    line_items: (lineItemsByBom[row.id] || []).map((item) => ({
      id: item.id,
      sequence_no: item.sequence_no,
      quantity: item.quantity,
      is_critical: item.is_critical,
      notes: item.notes,
      part_number: item.part_number,
      part_name: item.part_name,
      variant_code: item.part_variant_code,
      variant_name: item.part_variant_name,
    })),
  }));
};

const getBomApprovalData = async (_req, res) => {
  try {
    const [bomResult, lineItemResult] = await Promise.all([
      db.query(
        `SELECT bh.id, bh.bom_code, bh.version, bh.description, bh.is_active, bh.effective_from, bh.effective_until,
                bh.approved_by, bh.approved_at, bh.created_by, bh.created_at, bh.updated_at,
                p.product_name, p.product_number, p.category AS product_category,
                pv.variant_name, pv.variant_code,
                creator.full_name AS created_by_name,
                approver.full_name AS approved_by_name,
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
         ORDER BY
           CASE COALESCE(workflow.workflow_state, CASE WHEN bh.approved_at IS NOT NULL THEN 'approved' ELSE 'draft' END)
             WHEN 'pending_approval' THEN 0
             WHEN 'rejected' THEN 1
             WHEN 'approved' THEN 2
             ELSE 3
           END,
           bh.created_at DESC`
      ),
      db.query(
        `SELECT bli.id, bli.bom_id, bli.sequence_no, bli.quantity, bli.is_critical, bli.notes,
                pm.part_number, pm.part_name, pv.variant_code AS part_variant_code, pv.variant_name AS part_variant_name
         FROM bom_line_items bli
         JOIN parts_master pm ON pm.id = bli.part_id
         LEFT JOIN part_variants pv ON pv.id = bli.variant_id
         ORDER BY bli.sequence_no ASC`
      ),
    ]);

    const boms = mapApprovalBoms(bomResult.rows, lineItemResult.rows);

    res.json({
      success: true,
      data: {
        summary: {
          pending_boms: boms.filter((bom) => bom.workflow_state === 'pending_approval').length,
          approved_boms: boms.filter((bom) => bom.workflow_state === 'approved').length,
          rejected_boms: boms.filter((bom) => bom.workflow_state === 'rejected').length,
          total_line_items: boms.reduce((total, bom) => total + bom.line_items.length, 0),
        },
        boms,
      },
    });
  } catch (error) {
    console.error('Get BOM approval data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load BOM approval data' });
  }
};

const writeDecisionAudit = async (client, req, bomId, workflowState, comment) => {
  await client.query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values, ip_address, user_agent, notes)
     VALUES ($1, 'update', 'bom_headers', $2, $3::jsonb, NULLIF($4, '')::inet, $5, $6)`,
    [
      req.user?.id || null,
      bomId,
      JSON.stringify({ workflow_state: workflowState, decision: workflowState, comment: comment || null }),
      req.ip || '',
      req.get('user-agent') || null,
      comment || null,
    ]
  );
};

const notifyBomOwner = async (client, bom, title, message) => {
  if (!bom.created_by) return;

  await client.query(
    `INSERT INTO notifications (recipient_id, title, message, type, entity_type, entity_id)
     VALUES ($1, $2, $3, 'workflow', 'bom_headers', $4)`,
    [bom.created_by, title, message, bom.id]
  );
};

const approveBom = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const { comment } = req.body;

    await client.query('BEGIN');

    const bomResult = await client.query(
      `UPDATE bom_headers
       SET approved_by = $1, approved_at = NOW(), is_active = TRUE, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [req.user?.id || null, id]
    );

    if (!bomResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'BOM not found' });
    }

    await writeDecisionAudit(client, req, id, 'approved', comment || 'BOM approved');
    await notifyBomOwner(
      client,
      bomResult.rows[0],
      `BOM ${bomResult.rows[0].bom_code} approved`,
      comment || `BOM ${bomResult.rows[0].bom_code} has been approved for production use.`
    );

    await client.query('COMMIT');

    res.json({ success: true, data: bomResult.rows[0], message: 'BOM approved successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Approve BOM error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve BOM' });
  } finally {
    client.release();
  }
};

const rejectBom = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { id } = req.params;
    const { comment } = req.body;

    await client.query('BEGIN');

    const bomResult = await client.query('SELECT * FROM bom_headers WHERE id = $1', [id]);

    if (!bomResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'BOM not found' });
    }

    await client.query(
      `UPDATE bom_headers
       SET approved_by = NULL, approved_at = NULL, updated_at = NOW()
       WHERE id = $1`,
      [id]
    );

    await writeDecisionAudit(client, req, id, 'rejected', comment || 'BOM rejected');
    await notifyBomOwner(
      client,
      bomResult.rows[0],
      `BOM ${bomResult.rows[0].bom_code} needs revision`,
      comment || `BOM ${bomResult.rows[0].bom_code} was rejected and needs updates before approval.`
    );

    await client.query('COMMIT');

    res.json({ success: true, message: 'BOM rejected successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Reject BOM error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject BOM' });
  } finally {
    client.release();
  }
};

module.exports = {
  getBomApprovalData,
  approveBom,
  rejectBom,
};
