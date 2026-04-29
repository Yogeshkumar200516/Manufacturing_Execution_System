const db = require('../config/config');

const getOrganizationHierarchy = async (_req, res) => {
  try {
    const [plantsResult, linesResult, stationsResult, statsResult] = await Promise.all([
      db.query(
        `SELECT id, code, name, location, timezone, is_active, created_at, updated_at
         FROM plants
         ORDER BY created_at DESC`
      ),
      db.query(
        `SELECT id, plant_id, code, name, description, is_active, created_at, updated_at
         FROM production_lines
         ORDER BY created_at DESC`
      ),
      db.query(
        `SELECT id, line_id, code, name, description, status, ip_address::text AS ip_address,
                mqtt_topic_prefix, location_notes, display_config, is_active, created_at, updated_at
         FROM stations
         ORDER BY created_at DESC`
      ),
      db.query(
        `SELECT
            (SELECT COUNT(*) FROM plants) AS total_plants,
            (SELECT COUNT(*) FROM production_lines) AS total_lines,
            (SELECT COUNT(*) FROM stations) AS total_stations,
            (SELECT COUNT(*) FROM stations WHERE is_active = TRUE) AS active_stations`
      ),
    ]);

    const stationsByLine = stationsResult.rows.reduce((acc, station) => {
      if (!acc[station.line_id]) acc[station.line_id] = [];
      acc[station.line_id].push(station);
      return acc;
    }, {});

    const linesByPlant = linesResult.rows.reduce((acc, line) => {
      if (!acc[line.plant_id]) acc[line.plant_id] = [];
      acc[line.plant_id].push({
        ...line,
        stations: stationsByLine[line.id] || [],
      });
      return acc;
    }, {});

    const hierarchy = plantsResult.rows.map((plant) => ({
      ...plant,
      lines: linesByPlant[plant.id] || [],
    }));

    res.json({
      success: true,
      data: {
        hierarchy,
        stats: statsResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Get organization hierarchy error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch organization hierarchy' });
  }
};

const createPlant = async (req, res) => {
  try {
    const { code, name, location, timezone, is_active = true } = req.body;

    if (!code || !name) {
      return res.status(400).json({ success: false, message: 'Plant code and name are required' });
    }

    const result = await db.query(
      `INSERT INTO plants (code, name, location, timezone, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id, code, name, location, timezone, is_active, created_at, updated_at`,
      [code.trim(), name.trim(), location?.trim() || null, timezone?.trim() || 'Asia/Kolkata', is_active]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Plant created successfully' });
  } catch (error) {
    console.error('Create plant error:', error);
    res.status(500).json({ success: false, message: 'Failed to create plant' });
  }
};

const updatePlant = async (req, res) => {
  try {
    const { id } = req.params;
    const { code, name, location, timezone, is_active } = req.body;

    if (!code || !name) {
      return res.status(400).json({ success: false, message: 'Plant code and name are required' });
    }

    const result = await db.query(
      `UPDATE plants
       SET code = $1, name = $2, location = $3, timezone = $4, is_active = $5, updated_at = NOW()
       WHERE id = $6
       RETURNING id, code, name, location, timezone, is_active, created_at, updated_at`,
      [code.trim(), name.trim(), location?.trim() || null, timezone?.trim() || 'Asia/Kolkata', is_active, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Plant not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Plant updated successfully' });
  } catch (error) {
    console.error('Update plant error:', error);
    res.status(500).json({ success: false, message: 'Failed to update plant' });
  }
};

const createLine = async (req, res) => {
  try {
    const { plant_id, code, name, description, is_active = true } = req.body;

    if (!plant_id || !code || !name) {
      return res.status(400).json({ success: false, message: 'Plant, line code, and line name are required' });
    }

    const result = await db.query(
      `INSERT INTO production_lines (plant_id, code, name, description, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id, plant_id, code, name, description, is_active, created_at, updated_at`,
      [plant_id, code.trim(), name.trim(), description?.trim() || null, is_active]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Production line created successfully' });
  } catch (error) {
    console.error('Create line error:', error);
    res.status(500).json({ success: false, message: 'Failed to create production line' });
  }
};

const updateLine = async (req, res) => {
  try {
    const { id } = req.params;
    const { plant_id, code, name, description, is_active } = req.body;

    if (!plant_id || !code || !name) {
      return res.status(400).json({ success: false, message: 'Plant, line code, and line name are required' });
    }

    const result = await db.query(
      `UPDATE production_lines
       SET plant_id = $1, code = $2, name = $3, description = $4, is_active = $5, updated_at = NOW()
       WHERE id = $6
       RETURNING id, plant_id, code, name, description, is_active, created_at, updated_at`,
      [plant_id, code.trim(), name.trim(), description?.trim() || null, is_active, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Production line not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Production line updated successfully' });
  } catch (error) {
    console.error('Update line error:', error);
    res.status(500).json({ success: false, message: 'Failed to update production line' });
  }
};

const createStation = async (req, res) => {
  try {
    const {
      line_id,
      code,
      name,
      description,
      status = 'idle',
      ip_address,
      mqtt_topic_prefix,
      location_notes,
      display_config,
      is_active = true,
    } = req.body;

    if (!line_id || !code || !name) {
      return res.status(400).json({ success: false, message: 'Line, station code, and station name are required' });
    }

    const result = await db.query(
      `INSERT INTO stations
        (line_id, code, name, description, status, ip_address, mqtt_topic_prefix, location_notes, display_config, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5, NULLIF($6, '')::inet, $7, $8, $9::jsonb, $10, NOW())
       RETURNING id, line_id, code, name, description, status, ip_address::text AS ip_address,
                 mqtt_topic_prefix, location_notes, display_config, is_active, created_at, updated_at`,
      [
        line_id,
        code.trim(),
        name.trim(),
        description?.trim() || null,
        status,
        ip_address || null,
        mqtt_topic_prefix?.trim() || null,
        location_notes?.trim() || null,
        JSON.stringify(display_config || {}),
        is_active,
      ]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Station created successfully' });
  } catch (error) {
    console.error('Create station error:', error);
    res.status(500).json({ success: false, message: 'Failed to create station' });
  }
};

const updateStation = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      line_id,
      code,
      name,
      description,
      status,
      ip_address,
      mqtt_topic_prefix,
      location_notes,
      display_config,
      is_active,
    } = req.body;

    if (!line_id || !code || !name || !status) {
      return res.status(400).json({ success: false, message: 'Line, station code, station name, and status are required' });
    }

    const result = await db.query(
      `UPDATE stations
       SET line_id = $1,
           code = $2,
           name = $3,
           description = $4,
           status = $5,
           ip_address = NULLIF($6, '')::inet,
           mqtt_topic_prefix = $7,
           location_notes = $8,
           display_config = $9::jsonb,
           is_active = $10,
           updated_at = NOW()
       WHERE id = $11
       RETURNING id, line_id, code, name, description, status, ip_address::text AS ip_address,
                 mqtt_topic_prefix, location_notes, display_config, is_active, created_at, updated_at`,
      [
        line_id,
        code.trim(),
        name.trim(),
        description?.trim() || null,
        status,
        ip_address || null,
        mqtt_topic_prefix?.trim() || null,
        location_notes?.trim() || null,
        JSON.stringify(display_config || {}),
        is_active,
        id,
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Station not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Station updated successfully' });
  } catch (error) {
    console.error('Update station error:', error);
    res.status(500).json({ success: false, message: 'Failed to update station' });
  }
};

module.exports = {
  getOrganizationHierarchy,
  createPlant,
  updatePlant,
  createLine,
  updateLine,
  createStation,
  updateStation,
};
