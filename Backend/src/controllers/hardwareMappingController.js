const db = require('../config/config');

const safeJson = (value) => {
  try {
    return JSON.parse(value || '{}');
  } catch (_error) {
    return {};
  }
};

const buildHierarchy = (trolleyRows, palletRows, slotRows, mappingRows) => {
  const mappingsBySlot = mappingRows.reduce((acc, row) => {
    acc[row.slot_id] = row;
    return acc;
  }, {});

  const slotsByPallet = slotRows.reduce((acc, row) => {
    if (!acc[row.pallet_id]) acc[row.pallet_id] = [];
    acc[row.pallet_id].push({
      id: row.id,
      slot_code: row.slot_code,
      slot_label: row.slot_label,
      slot_position: row.slot_position,
      load_sensor_id: row.load_sensor_id,
      led_device_id: row.led_device_id,
      ir_sensor_id: row.ir_sensor_id,
      capacity: row.capacity,
      is_active: row.is_active,
      created_at: row.created_at,
      hardware: {
        load_sensor_code: row.load_sensor_code,
        led_device_code: row.slot_led_device_code,
        ir_sensor_code: row.ir_sensor_code,
      },
      current_mapping: mappingsBySlot[row.id]
        ? {
            id: mappingsBySlot[row.id].id,
            part_id: mappingsBySlot[row.id].part_id,
            part_number: mappingsBySlot[row.id].part_number,
            part_name: mappingsBySlot[row.id].part_name,
            variant_id: mappingsBySlot[row.id].variant_id,
            variant_code: mappingsBySlot[row.id].variant_code,
            variant_name: mappingsBySlot[row.id].variant_name,
            quantity: mappingsBySlot[row.id].quantity,
            rfid_expected: mappingsBySlot[row.id].rfid_expected,
            valid_from: mappingsBySlot[row.id].valid_from,
            valid_until: mappingsBySlot[row.id].valid_until,
            notes: mappingsBySlot[row.id].notes,
          }
        : null,
    });
    return acc;
  }, {});

  const palletsByTrolley = palletRows.reduce((acc, row) => {
    if (!acc[row.trolley_id]) acc[row.trolley_id] = [];
    acc[row.trolley_id].push({
      id: row.id,
      pallet_code: row.pallet_code,
      label: row.label,
      position: row.position,
      rfid_tag: row.rfid_tag,
      led_device_id: row.led_device_id,
      is_active: row.is_active,
      created_at: row.created_at,
      led_device_code: row.pallet_led_device_code,
      slots: slotsByPallet[row.id] || [],
    });
    return acc;
  }, {});

  return trolleyRows.map((row) => ({
    id: row.id,
    station_id: row.station_id,
    code: row.code,
    name: row.name,
    rfid_tag: row.rfid_tag,
    barcode: row.barcode,
    description: row.description,
    is_mobile: row.is_mobile,
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at,
    station_name: row.station_name,
    line_name: row.line_name,
    pallets: palletsByTrolley[row.id] || [],
  }));
};

const getHardwareMappingData = async (_req, res) => {
  try {
    const [stationsResult, deviceResult, trolleyResult, palletResult, slotResult, mappingResult, partsResult] = await Promise.all([
      db.query(
        `SELECT s.id, s.code, s.name, pl.name AS line_name
         FROM stations s
         JOIN production_lines pl ON pl.id = s.line_id
         WHERE s.is_active = TRUE
         ORDER BY pl.name ASC, s.name ASC`
      ),
      db.query(
        `SELECT hd.id, hd.station_id, hd.device_type, hd.device_code, hd.label, hd.mqtt_topic, hd.status,
                hd.config, hd.calibration_data, hd.last_heartbeat_at, hd.last_error_at, hd.firmware_version,
                hd.notes, hd.is_active, hd.created_at, hd.updated_at, s.name AS station_name
         FROM hardware_devices hd
         JOIN stations s ON s.id = hd.station_id
         ORDER BY hd.created_at DESC`
      ),
      db.query(
        `SELECT t.id, t.station_id, t.code, t.name, t.rfid_tag, t.barcode, t.description, t.is_mobile, t.is_active,
                t.created_at, t.updated_at, s.name AS station_name, pl.name AS line_name
         FROM trolleys t
         LEFT JOIN stations s ON s.id = t.station_id
         LEFT JOIN production_lines pl ON pl.id = s.line_id
         ORDER BY t.created_at DESC`
      ),
      db.query(
        `SELECT p.id, p.trolley_id, p.pallet_code, p.label, p.position, p.rfid_tag, p.led_device_id, p.is_active,
                p.created_at, led.device_code AS pallet_led_device_code
         FROM pallets p
         LEFT JOIN hardware_devices led ON led.id = p.led_device_id
         ORDER BY p.position ASC`
      ),
      db.query(
        `SELECT ps.id, ps.pallet_id, ps.slot_code, ps.slot_label, ps.slot_position, ps.load_sensor_id, ps.led_device_id,
                ps.ir_sensor_id, ps.capacity, ps.is_active, ps.created_at,
                load_dev.device_code AS load_sensor_code,
                led_dev.device_code AS slot_led_device_code,
                ir_dev.device_code AS ir_sensor_code
         FROM pallet_slots ps
         LEFT JOIN hardware_devices load_dev ON load_dev.id = ps.load_sensor_id
         LEFT JOIN hardware_devices led_dev ON led_dev.id = ps.led_device_id
         LEFT JOIN hardware_devices ir_dev ON ir_dev.id = ps.ir_sensor_id
         ORDER BY ps.slot_position ASC`
      ),
      db.query(
        `SELECT latest_map.id, latest_map.slot_id, latest_map.part_id, latest_map.variant_id, latest_map.quantity,
                latest_map.rfid_expected, latest_map.valid_from, latest_map.valid_until, latest_map.notes,
                pm.part_number, pm.part_name, pv.variant_code, pv.variant_name
         FROM (
           SELECT DISTINCT ON (spm.slot_id)
             spm.id, spm.slot_id, spm.part_id, spm.variant_id, spm.quantity, spm.rfid_expected,
             spm.valid_from, spm.valid_until, spm.notes
           FROM slot_part_mappings spm
           ORDER BY spm.slot_id, spm.created_at DESC
         ) latest_map
         JOIN parts_master pm ON pm.id = latest_map.part_id
         LEFT JOIN part_variants pv ON pv.id = latest_map.variant_id`
      ),
      db.query(
        `SELECT pm.id, pm.part_number, pm.part_name, pv.id AS variant_id, pv.variant_code, pv.variant_name
         FROM parts_master pm
         LEFT JOIN part_variants pv ON pv.part_id = pm.id
         WHERE pm.is_active = TRUE
         ORDER BY pm.part_name ASC, pv.variant_code ASC`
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

    const hierarchy = buildHierarchy(trolleyResult.rows, palletResult.rows, slotResult.rows, mappingResult.rows);

    res.json({
      success: true,
      data: {
        summary: {
          total_devices: deviceResult.rows.length,
          online_devices: deviceResult.rows.filter((device) => device.status === 'online').length,
          total_trolleys: hierarchy.length,
          total_slots: slotResult.rows.length,
        },
        stations: stationsResult.rows,
        devices: deviceResult.rows,
        hierarchy,
        parts,
        device_types: ['raspberry_pi', 'led_strip', 'load_sensor', 'ir_sensor', 'rfid_scanner', 'barcode_scanner', 'camera', 'buzzer', 'push_button', 'display', 'lcd'],
        device_statuses: ['online', 'offline', 'error', 'maintenance', 'unknown'],
      },
    });
  } catch (error) {
    console.error('Get hardware mapping data error:', error);
    res.status(500).json({ success: false, message: 'Failed to load hardware mapping data' });
  }
};

const createDevice = async (req, res) => {
  try {
    const {
      station_id,
      device_type,
      device_code,
      label,
      mqtt_topic,
      status = 'unknown',
      config = {},
      calibration_data = {},
      firmware_version,
      notes,
      is_active = true,
    } = req.body;

    if (!station_id || !device_type || !device_code) {
      return res.status(400).json({ success: false, message: 'Station, device type, and device code are required' });
    }

    const result = await db.query(
      `INSERT INTO hardware_devices
        (station_id, device_type, device_code, label, mqtt_topic, status, config, calibration_data, firmware_version, notes, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11, NOW())
       RETURNING *`,
      [
        station_id,
        device_type,
        device_code.trim(),
        label?.trim() || null,
        mqtt_topic?.trim() || null,
        status,
        JSON.stringify(config),
        JSON.stringify(calibration_data),
        firmware_version?.trim() || null,
        notes?.trim() || null,
        is_active,
      ]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Hardware device created successfully' });
  } catch (error) {
    console.error('Create hardware device error:', error);
    res.status(500).json({ success: false, message: 'Failed to create hardware device' });
  }
};

const updateDevice = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      station_id,
      device_type,
      device_code,
      label,
      mqtt_topic,
      status = 'unknown',
      config = {},
      calibration_data = {},
      firmware_version,
      notes,
      is_active = true,
    } = req.body;

    if (!station_id || !device_type || !device_code) {
      return res.status(400).json({ success: false, message: 'Station, device type, and device code are required' });
    }

    const result = await db.query(
      `UPDATE hardware_devices
       SET station_id = $1,
           device_type = $2,
           device_code = $3,
           label = $4,
           mqtt_topic = $5,
           status = $6,
           config = $7::jsonb,
           calibration_data = $8::jsonb,
           firmware_version = $9,
           notes = $10,
           is_active = $11,
           updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        station_id,
        device_type,
        device_code.trim(),
        label?.trim() || null,
        mqtt_topic?.trim() || null,
        status,
        JSON.stringify(config),
        JSON.stringify(calibration_data),
        firmware_version?.trim() || null,
        notes?.trim() || null,
        is_active,
        id,
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Hardware device not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Hardware device updated successfully' });
  } catch (error) {
    console.error('Update hardware device error:', error);
    res.status(500).json({ success: false, message: 'Failed to update hardware device' });
  }
};

const createTrolley = async (req, res) => {
  try {
    const {
      station_id,
      code,
      name,
      rfid_tag,
      barcode,
      description,
      is_mobile = true,
      is_active = true,
    } = req.body;

    if (!station_id || !code) {
      return res.status(400).json({ success: false, message: 'Station and trolley code are required' });
    }

    const result = await db.query(
      `INSERT INTO trolleys (station_id, code, name, rfid_tag, barcode, description, is_mobile, is_active, updated_at)
       VALUES ($1, $2, $3, NULLIF($4, ''), NULLIF($5, ''), $6, $7, $8, NOW())
       RETURNING *`,
      [station_id, code.trim(), name?.trim() || null, rfid_tag || '', barcode || '', description?.trim() || null, is_mobile, is_active]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Trolley created successfully' });
  } catch (error) {
    console.error('Create trolley error:', error);
    res.status(500).json({ success: false, message: 'Failed to create trolley' });
  }
};

const updateTrolley = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      station_id,
      code,
      name,
      rfid_tag,
      barcode,
      description,
      is_mobile = true,
      is_active = true,
    } = req.body;

    if (!station_id || !code) {
      return res.status(400).json({ success: false, message: 'Station and trolley code are required' });
    }

    const result = await db.query(
      `UPDATE trolleys
       SET station_id = $1,
           code = $2,
           name = $3,
           rfid_tag = NULLIF($4, ''),
           barcode = NULLIF($5, ''),
           description = $6,
           is_mobile = $7,
           is_active = $8,
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [station_id, code.trim(), name?.trim() || null, rfid_tag || '', barcode || '', description?.trim() || null, is_mobile, is_active, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Trolley not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Trolley updated successfully' });
  } catch (error) {
    console.error('Update trolley error:', error);
    res.status(500).json({ success: false, message: 'Failed to update trolley' });
  }
};

const createPallet = async (req, res) => {
  try {
    const { trolley_id, pallet_code, label, position, rfid_tag, led_device_id, is_active = true } = req.body;

    if (!trolley_id || !pallet_code || !position) {
      return res.status(400).json({ success: false, message: 'Trolley, pallet code, and position are required' });
    }

    const result = await db.query(
      `INSERT INTO pallets (trolley_id, pallet_code, label, position, rfid_tag, led_device_id, is_active)
       VALUES ($1, $2, $3, $4, NULLIF($5, ''), $6, $7)
       RETURNING *`,
      [trolley_id, pallet_code.trim(), label?.trim() || null, position, rfid_tag || '', led_device_id || null, is_active]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Pallet created successfully' });
  } catch (error) {
    console.error('Create pallet error:', error);
    res.status(500).json({ success: false, message: 'Failed to create pallet' });
  }
};

const updatePallet = async (req, res) => {
  try {
    const { id } = req.params;
    const { trolley_id, pallet_code, label, position, rfid_tag, led_device_id, is_active = true } = req.body;

    if (!trolley_id || !pallet_code || !position) {
      return res.status(400).json({ success: false, message: 'Trolley, pallet code, and position are required' });
    }

    const result = await db.query(
      `UPDATE pallets
       SET trolley_id = $1,
           pallet_code = $2,
           label = $3,
           position = $4,
           rfid_tag = NULLIF($5, ''),
           led_device_id = $6,
           is_active = $7
       WHERE id = $8
       RETURNING *`,
      [trolley_id, pallet_code.trim(), label?.trim() || null, position, rfid_tag || '', led_device_id || null, is_active, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Pallet not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Pallet updated successfully' });
  } catch (error) {
    console.error('Update pallet error:', error);
    res.status(500).json({ success: false, message: 'Failed to update pallet' });
  }
};

const createSlot = async (req, res) => {
  try {
    const {
      pallet_id,
      slot_code,
      slot_label,
      slot_position,
      load_sensor_id,
      led_device_id,
      ir_sensor_id,
      capacity = 1,
      is_active = true,
    } = req.body;

    if (!pallet_id || !slot_code || !slot_position) {
      return res.status(400).json({ success: false, message: 'Pallet, slot code, and slot position are required' });
    }

    const result = await db.query(
      `INSERT INTO pallet_slots
        (pallet_id, slot_code, slot_label, slot_position, load_sensor_id, led_device_id, ir_sensor_id, capacity, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [pallet_id, slot_code.trim(), slot_label?.trim() || null, slot_position, load_sensor_id || null, led_device_id || null, ir_sensor_id || null, capacity, is_active]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Slot created successfully' });
  } catch (error) {
    console.error('Create slot error:', error);
    res.status(500).json({ success: false, message: 'Failed to create slot' });
  }
};

const updateSlot = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      pallet_id,
      slot_code,
      slot_label,
      slot_position,
      load_sensor_id,
      led_device_id,
      ir_sensor_id,
      capacity = 1,
      is_active = true,
    } = req.body;

    if (!pallet_id || !slot_code || !slot_position) {
      return res.status(400).json({ success: false, message: 'Pallet, slot code, and slot position are required' });
    }

    const result = await db.query(
      `UPDATE pallet_slots
       SET pallet_id = $1,
           slot_code = $2,
           slot_label = $3,
           slot_position = $4,
           load_sensor_id = $5,
           led_device_id = $6,
           ir_sensor_id = $7,
           capacity = $8,
           is_active = $9
       WHERE id = $10
       RETURNING *`,
      [pallet_id, slot_code.trim(), slot_label?.trim() || null, slot_position, load_sensor_id || null, led_device_id || null, ir_sensor_id || null, capacity, is_active, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Slot not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Slot updated successfully' });
  } catch (error) {
    console.error('Update slot error:', error);
    res.status(500).json({ success: false, message: 'Failed to update slot' });
  }
};

const upsertSlotPartMapping = async (req, res) => {
  const client = await db.pool.connect();

  try {
    const { slot_id, part_id, variant_id, quantity = 1, rfid_expected, valid_from, valid_until, notes } = req.body;

    if (!slot_id || !part_id) {
      return res.status(400).json({ success: false, message: 'Slot and part are required for mapping' });
    }

    await client.query('BEGIN');

    await client.query(
      `UPDATE slot_part_mappings
       SET valid_until = NOW()
       WHERE slot_id = $1 AND valid_until IS NULL`,
      [slot_id]
    );

    const result = await client.query(
      `INSERT INTO slot_part_mappings
        (slot_id, part_id, variant_id, quantity, rfid_expected, valid_from, valid_until, mapped_by, notes)
       VALUES ($1, $2, $3, $4, NULLIF($5, ''), COALESCE($6::timestamptz, NOW()), NULLIF($7, '')::timestamptz, $8, $9)
       RETURNING *`,
      [slot_id, part_id, variant_id || null, quantity, rfid_expected || '', valid_from || null, valid_until || '', req.user?.id || null, notes?.trim() || null]
    );

    await client.query('COMMIT');

    res.status(201).json({ success: true, data: result.rows[0], message: 'Slot mapping saved successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Save slot part mapping error:', error);
    res.status(500).json({ success: false, message: 'Failed to save slot part mapping' });
  } finally {
    client.release();
  }
};

module.exports = {
  getHardwareMappingData,
  createDevice,
  updateDevice,
  createTrolley,
  updateTrolley,
  createPallet,
  updatePallet,
  createSlot,
  updateSlot,
  upsertSlotPartMapping,
  safeJson,
};
