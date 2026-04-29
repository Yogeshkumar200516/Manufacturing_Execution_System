const db = require('../config/config');

const workOrderStatuses = ['draft', 'released', 'in_progress', 'paused', 'completed', 'cancelled', 'on_hold'];
const shiftOptions = ['morning', 'afternoon', 'night', 'general'];

/* =========================
   🔥 COMMON HELPERS
========================= */

const safeUUID = (val) => (val && val !== "" ? val : null);
const safeStr  = (val) => (val && val !== "" ? val : null);

const getWorkOrders = async (_req, res) => {
  try {
    const [workOrdersResult, referencesResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT wo.id, wo.wo_number, wo.product_id, wo.variant_id, wo.bom_id, wo.sequence_id, wo.station_id, wo.trolley_id,
                wo.status, wo.priority, wo.target_quantity, wo.completed_quantity, wo.rejected_quantity, wo.shift,
                wo.scheduled_start, wo.scheduled_end, wo.actual_start, wo.actual_end, wo.notes, wo.created_by,
                wo.released_by, wo.released_at, wo.closed_by, wo.closed_at, wo.created_at, wo.updated_at,
                p.product_number, p.product_name,
                pv.variant_code, pv.variant_name,
                bh.bom_code, bh.version AS bom_version,
                seq.sequence_name, seq.version AS sequence_version,
                st.code AS station_code, st.name AS station_name,
                tr.code AS trolley_code, tr.name AS trolley_name,
                creator.full_name AS created_by_name,
                releaser.full_name AS released_by_name,
                closer.full_name AS closed_by_name,
                COALESCE(assignments.active_assignments, 0) AS active_assignments,
                COALESCE(assignments.primary_operator_name, '') AS primary_operator_name
         FROM work_orders wo
         JOIN products p ON p.id = wo.product_id
         LEFT JOIN product_variants pv ON pv.id = wo.variant_id
         JOIN bom_headers bh ON bh.id = wo.bom_id
         JOIN assembly_sequences seq ON seq.id = wo.sequence_id
         JOIN stations st ON st.id = wo.station_id
         LEFT JOIN trolleys tr ON tr.id = wo.trolley_id
         LEFT JOIN users creator ON creator.id = wo.created_by
         LEFT JOIN users releaser ON releaser.id = wo.released_by
         LEFT JOIN users closer ON closer.id = wo.closed_by
         LEFT JOIN LATERAL (
           SELECT
             COUNT(*) FILTER (WHERE woa.unassigned_at IS NULL) AS active_assignments,
             MAX(CASE WHEN woa.unassigned_at IS NULL AND woa.is_primary = TRUE THEN u.full_name END) AS primary_operator_name
           FROM work_order_operator_assignments woa
           JOIN users u ON u.id = woa.operator_id
           WHERE woa.wo_id = wo.id
         ) assignments ON TRUE
         ORDER BY
           CASE wo.status
             WHEN 'in_progress' THEN 0
             WHEN 'released' THEN 1
             WHEN 'draft' THEN 2
             WHEN 'paused' THEN 3
             ELSE 4
           END,
           wo.created_at DESC`
      ),

      db.query(
        `SELECT
            (SELECT json_agg(row_to_json(t)) FROM (
              SELECT bh.id, bh.product_id, bh.variant_id, bh.bom_code, bh.version, p.product_name, p.product_number, pv.variant_name, pv.variant_code
              FROM bom_headers bh
              JOIN products p ON p.id = bh.product_id
              LEFT JOIN product_variants pv ON pv.id = bh.variant_id
              WHERE bh.approved_at IS NOT NULL AND bh.is_active = TRUE
              ORDER BY bh.created_at DESC
            ) t) AS boms,
            (SELECT json_agg(row_to_json(t)) FROM (
              SELECT seq.id, seq.bom_id, seq.station_id, seq.sequence_name, seq.version, seq.total_steps,
                     bh.bom_code, st.name AS station_name
              FROM assembly_sequences seq
              JOIN bom_headers bh ON bh.id = seq.bom_id
              JOIN stations st ON st.id = seq.station_id
              WHERE seq.is_active = TRUE
              ORDER BY seq.created_at DESC
            ) t) AS sequences,
            (SELECT json_agg(row_to_json(t)) FROM (
              SELECT st.id, st.code, st.name, pl.name AS line_name
              FROM stations st
              JOIN production_lines pl ON pl.id = st.line_id
              WHERE st.is_active = TRUE
              ORDER BY pl.name ASC, st.name ASC
            ) t) AS stations,
            (SELECT json_agg(row_to_json(t)) FROM (
              SELECT tr.id, tr.station_id, tr.code, tr.name
              FROM trolleys tr
              WHERE tr.is_active = TRUE
              ORDER BY tr.code ASC
            ) t) AS trolleys,
            (SELECT json_agg(row_to_json(t)) FROM (
              SELECT pv.id, pv.product_id, pv.variant_code, pv.variant_name
              FROM product_variants pv
              WHERE pv.is_active = TRUE
              ORDER BY pv.variant_code ASC
            ) t) AS product_variants`
      ),

      db.query(
        `SELECT
            COUNT(*) AS total_work_orders,
            COUNT(*) FILTER (WHERE status = 'draft') AS draft_work_orders,
            COUNT(*) FILTER (WHERE status = 'released') AS released_work_orders,
            COUNT(*) FILTER (WHERE status = 'in_progress') AS in_progress_work_orders,
            COUNT(*) FILTER (WHERE status = 'completed') AS completed_work_orders
         FROM work_orders`
      ),
    ]);

    res.json({
      success: true,
      data: {
        work_orders: workOrdersResult.rows,
        summary: summaryResult.rows[0],
        references: {
          boms: referencesResult.rows[0].boms || [],
          sequences: referencesResult.rows[0].sequences || [],
          stations: referencesResult.rows[0].stations || [],
          trolleys: referencesResult.rows[0].trolleys || [],
          product_variants: referencesResult.rows[0].product_variants || [],
          work_order_statuses: workOrderStatuses,
          shift_options: shiftOptions,
        },
      },
    });
  } catch (error) {
    console.error('Get work orders error:', error);
    res.status(500).json({ success: false, message: 'Failed to load work order management data' });
  }
};

/* =========================
   🔥 CREATE WORK ORDER
========================= */

const createWorkOrder = async (req, res) => {
  try {
    const {
      wo_number,
      product_id,
      variant_id,
      bom_id,
      sequence_id,
      station_id,
      trolley_id,
      status = 'draft',
      priority = 5,
      target_quantity = 1,
      shift,
      scheduled_start,
      scheduled_end,
      notes,
    } = req.body;

    if (!wo_number || !product_id || !bom_id || !sequence_id || !station_id) {
      return res.status(400).json({ success: false, message: 'Required fields missing: wo_number, product_id, bom_id, sequence_id, station_id' });
    }

    const result = await db.query(
      `INSERT INTO work_orders
        (wo_number, product_id, variant_id, bom_id, sequence_id, station_id, trolley_id, status,
         priority, target_quantity, shift, scheduled_start, scheduled_end, notes,
         created_by, released_by, released_at, actual_start, actual_end, closed_by, closed_at, updated_at)
       VALUES
        ($1, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, $7, $8::work_order_status,
         $9, $10, $11, $12, $13, $14,
         $15::uuid,
         CASE WHEN $8::work_order_status = 'released' THEN $15::uuid ELSE NULL END,
         CASE WHEN $8::work_order_status = 'released' THEN NOW() ELSE NULL END,
         CASE WHEN $8::work_order_status = 'in_progress' THEN NOW() ELSE NULL END,
         CASE WHEN $8::work_order_status = 'completed' THEN NOW() ELSE NULL END,
         CASE WHEN $8::work_order_status IN ('completed','cancelled') THEN $15::uuid ELSE NULL END,
         CASE WHEN $8::work_order_status IN ('completed','cancelled') THEN NOW() ELSE NULL END,
         NOW())
       RETURNING *`,
      [
        wo_number.trim(),
        safeUUID(product_id),
        // variant_id: cast only when non-null to avoid invalid UUID cast on empty string
        safeUUID(variant_id) ? safeUUID(variant_id) : null,
        safeUUID(bom_id),
        safeUUID(sequence_id),
        safeUUID(station_id),
        safeUUID(trolley_id) ? safeUUID(trolley_id) : null,
        status,
        priority,
        target_quantity,
        safeStr(shift),
        safeStr(scheduled_start),
        safeStr(scheduled_end),
        notes?.trim() || null,
        safeUUID(req.user?.id),
      ]
    );

    res.status(201).json({ success: true, message: 'Work order created successfully', data: result.rows[0] });

  } catch (error) {
    console.error('Create work order error:', error);
    res.status(500).json({ success: false, message: error.detail || 'Failed to create work order' });
  }
};

/* =========================
   🔥 UPDATE WORK ORDER
========================= */

const updateWorkOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE work_orders
       SET wo_number          = $1,
           product_id         = $2::uuid,
           variant_id         = $3,
           bom_id             = $4::uuid,
           sequence_id        = $5::uuid,
           station_id         = $6::uuid,
           trolley_id         = $7,
           status             = $8::work_order_status,
           priority           = $9,
           target_quantity    = $10,
           completed_quantity = $11,
           rejected_quantity  = $12,
           shift              = $13,
           scheduled_start    = $14,
           scheduled_end      = $15,
           notes              = $16,
           updated_at         = NOW()
       WHERE id = $17::uuid
       RETURNING *`,
      [
        req.body.wo_number,
        safeUUID(req.body.product_id),
        safeUUID(req.body.variant_id) || null,          // no ::uuid cast when null
        safeUUID(req.body.bom_id),
        safeUUID(req.body.sequence_id),
        safeUUID(req.body.station_id),
        safeUUID(req.body.trolley_id) || null,
        req.body.status,
        req.body.priority,
        req.body.target_quantity,
        req.body.completed_quantity,
        req.body.rejected_quantity,
        safeStr(req.body.shift),
        safeStr(req.body.scheduled_start),
        safeStr(req.body.scheduled_end),
        req.body.notes || null,
        safeUUID(id),
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Work order not found' });
    }

    res.json({ success: true, message: 'Work order updated successfully', data: result.rows[0] });

  } catch (error) {
    console.error('Update work order error:', error);
    res.status(500).json({ success: false, message: error.detail || 'Failed to update work order' });
  }
};

/* =========================
   🔥 STATUS UPDATE
========================= */

const updateWorkOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!workOrderStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status. Must be one of: ${workOrderStatuses.join(', ')}` });
    }

    const result = await db.query(
      `UPDATE work_orders
       SET status     = $1::work_order_status,
           updated_at = NOW(),
           released_by  = CASE WHEN $1::work_order_status = 'released'  THEN $3::uuid ELSE released_by  END,
           released_at  = CASE WHEN $1::work_order_status = 'released'  THEN NOW()    ELSE released_at  END,
           actual_start = CASE WHEN $1::work_order_status = 'in_progress' THEN COALESCE(actual_start, NOW()) ELSE actual_start END,
           actual_end   = CASE WHEN $1::work_order_status IN ('completed','cancelled') THEN NOW() ELSE actual_end END,
           closed_by    = CASE WHEN $1::work_order_status IN ('completed','cancelled') THEN $3::uuid ELSE closed_by END,
           closed_at    = CASE WHEN $1::work_order_status IN ('completed','cancelled') THEN NOW()    ELSE closed_at END
       WHERE id = $2::uuid
       RETURNING *`,
      [status, safeUUID(id), safeUUID(req.user?.id)]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Work order not found' });
    }

    res.json({ success: true, message: `Status updated to ${status}`, data: result.rows[0] });

  } catch (error) {
    console.error('Status update error:', error);
    res.status(500).json({ success: false, message: error.detail || 'Failed to update status' });
  }
};

/* =========================
   🔥 BULK RELEASE
========================= */

const bulkReleaseWorkOrders = async (req, res) => {
  try {
    const { ids = [] } = req.body;

    if (!ids.length) {
      return res.status(400).json({ success: false, message: 'No work order IDs provided' });
    }

    const result = await db.query(
      `UPDATE work_orders
       SET status      = 'released'::work_order_status,
           released_by = $2::uuid,
           released_at = NOW(),
           updated_at  = NOW()
       WHERE id = ANY($1::uuid[]) AND status = 'draft'
       RETURNING id`,
      [ids, safeUUID(req.user?.id)]
    );

    res.json({
      success: true,
      message: `${result.rowCount} work order(s) released successfully`,
      count: result.rowCount,
    });

  } catch (error) {
    console.error('Bulk release error:', error);
    res.status(500).json({ success: false, message: error.detail || 'Failed to bulk release work orders' });
  }
};

module.exports = {
  getWorkOrders,
  createWorkOrder,
  updateWorkOrder,
  updateWorkOrderStatus,
  bulkReleaseWorkOrders,
};