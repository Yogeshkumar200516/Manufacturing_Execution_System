const db = require('../config/config');

const getUsers = async (_req, res) => {
  try {
    const [usersResult, summaryResult] = await Promise.all([
      db.query(
        `SELECT id, employee_id, username, email, full_name, role, status, rfid_tag, phone,
                avatar_url, last_login_at, failed_login_count, locked_until, created_at, updated_at
         FROM users
         WHERE deleted_at IS NULL
         ORDER BY created_at DESC`
      ),
      db.query(
        `SELECT
            COUNT(*) AS total_users,
            COUNT(*) FILTER (WHERE status = 'active') AS active_users,
            COUNT(*) FILTER (WHERE role = 'operator') AS operators,
            COUNT(*) FILTER (WHERE rfid_tag IS NOT NULL AND rfid_tag <> '') AS rfid_linked
         FROM users
         WHERE deleted_at IS NULL`
      ),
    ]);

    res.json({
      success: true,
      data: {
        users: usersResult.rows,
        summary: summaryResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
};

const createUser = async (req, res) => {
  try {
    const {
      employee_id,
      username,
      email,
      password,
      full_name,
      role,
      status = 'active',
      rfid_tag,
      phone,
      avatar_url,
    } = req.body;

    if (!employee_id || !username || !password || !full_name || !role) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID, username, password, full name, and role are required',
      });
    }

    const result = await db.query(
      `INSERT INTO users
        (employee_id, username, email, password_hash, full_name, role, status, rfid_tag, phone, avatar_url, created_by, password_changed_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NULLIF($8, ''), NULLIF($9, ''), NULLIF($10, ''), $11, NOW(), NOW())
       RETURNING id, employee_id, username, email, full_name, role, status, rfid_tag, phone,
                 avatar_url, last_login_at, failed_login_count, locked_until, created_at, updated_at`,
      [
        employee_id.trim(),
        username.trim(),
        email?.trim() || null,
        password,
        full_name.trim(),
        role,
        status,
        rfid_tag || '',
        phone || '',
        avatar_url || '',
        req.user?.id || null,
      ]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'User created successfully' });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ success: false, message: 'Failed to create user' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      employee_id,
      username,
      email,
      password,
      full_name,
      role,
      status,
      rfid_tag,
      phone,
      avatar_url,
    } = req.body;

    if (!employee_id || !username || !full_name || !role || !status) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID, username, full name, role, and status are required',
      });
    }

    const existingUser = await db.query('SELECT password_hash FROM users WHERE id = $1 AND deleted_at IS NULL', [id]);

    if (!existingUser.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const passwordHash = password || existingUser.rows[0].password_hash;

    const result = await db.query(
      `UPDATE users
       SET employee_id = $1,
           username = $2,
           email = $3,
           password_hash = $4,
           full_name = $5,
           role = $6,
           status = $7,
           rfid_tag = NULLIF($8, ''),
           phone = NULLIF($9, ''),
           avatar_url = NULLIF($10, ''),
           password_changed_at = CASE WHEN $11 THEN NOW() ELSE password_changed_at END,
           updated_at = NOW()
       WHERE id = $12 AND deleted_at IS NULL
       RETURNING id, employee_id, username, email, full_name, role, status, rfid_tag, phone,
                 avatar_url, last_login_at, failed_login_count, locked_until, created_at, updated_at`,
      [
        employee_id.trim(),
        username.trim(),
        email?.trim() || null,
        passwordHash,
        full_name.trim(),
        role,
        status,
        rfid_tag || '',
        phone || '',
        avatar_url || '',
        Boolean(password),
        id,
      ]
    );

    res.json({ success: true, data: result.rows[0], message: 'User updated successfully' });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ success: false, message: 'Failed to update user' });
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required' });
    }

    const result = await db.query(
      `UPDATE users
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING id, employee_id, username, email, full_name, role, status, rfid_tag, phone,
                 avatar_url, last_login_at, failed_login_count, locked_until, created_at, updated_at`,
      [status, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: result.rows[0], message: 'User status updated successfully' });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update user status' });
  }
};

module.exports = {
  getUsers,
  createUser,
  updateUser,
  updateUserStatus,
};
