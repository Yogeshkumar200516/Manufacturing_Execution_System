const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/config');

const login = async (req, res) => {
  try {
    const {
      username,
      password,
      rfidTag,
      pin,
      stationId,
      loginMethod = 'password',
    } = req.body;

    if (loginMethod === 'rfid' && (!rfidTag || !pin)) {
      return res.status(400).json({
        success: false,
        message: 'RFID tag and PIN are required',
      });
    }

    if (loginMethod !== 'rfid' && (!username || !password)) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required',
      });
    }

    const lookupField = loginMethod === 'rfid' ? 'rfid_tag' : 'username';
    const lookupValue = loginMethod === 'rfid' ? rfidTag : username;

    const userResult = await db.query(
      `SELECT * FROM users WHERE ${lookupField} = $1 AND deleted_at IS NULL`,
      [lookupValue]
    );

    if (!userResult.rows.length) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    const user = userResult.rows[0];
    const secret = loginMethod === 'rfid' ? pin : password;

    const passwordMatches = secret === user.password_hash;

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'User account is not active',
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role,
        employeeId: user.employee_id,
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    await Promise.all([
      db.query(
        `UPDATE users
         SET last_login_at = NOW(),
             failed_login_count = 0,
             locked_until = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [user.id]
      ),
      db.query(
        `INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, station_id, expires_at)
         VALUES ($1, $2, NULLIF($3, '')::inet, $4, $5, NOW() + INTERVAL '8 hours')`,
        [user.id, tokenHash, req.ip || '', req.get('user-agent') || null, stationId || null]
      ),
    ]);

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        fullName: user.full_name,
        employeeId: user.employee_id,
        stationId: stationId || null,
      },
      message: 'Login successful',
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

const getStationOptions = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT id, code, name, status, mqtt_topic_prefix, ip_address::text AS ip_address
       FROM stations
       WHERE is_active = TRUE
       ORDER BY name ASC`
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get stations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch station list',
    });
  }
};

module.exports = { login, getStationOptions };
