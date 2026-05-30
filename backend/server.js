// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

// MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'municipality',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Simple query helper
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/* ---------------- Departments ---------------- */
app.get('/api/departments', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM departments ORDER BY id');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/departments', async (req, res) => {
  const { name, code, description } = req.body;
  try {
    const r = await query('INSERT INTO departments (name, code, description) VALUES (?, ?, ?)', [name, code || null, description || null]);
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/departments/:id', async (req, res) => {
  const id = req.params.id;
  const { name, code, description } = req.body;
  try {
    await query('UPDATE departments SET name=?, code=?, description=? WHERE id=?', [name, code || null, description || null, id]);
    const rows = await query('SELECT * FROM departments WHERE id=?', [id]);
    res.json({ success: true, department: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/departments/:id', async (req, res) => {
  try {
    await query('DELETE FROM departments WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Employees ---------------- */
/* Supports: GET /api/employees (all) and GET /api/employees?department_id=ID
   Now includes ward name (maintained ward) and department name.
*/
app.get('/api/employees', async (req, res) => {
  try {
    const deptId = req.query.department_id;
    if (deptId) {
      const rows = await query(
        `SELECT e.*, d.name AS department_name, w.name AS ward_name
         FROM employees e
         LEFT JOIN departments d ON e.department_id = d.id
         LEFT JOIN wards w ON e.maintained_ward_id = w.id
         WHERE e.department_id = ?
         ORDER BY e.full_name`,
        [deptId]
      );
      return res.json(rows);
    }

    const rows = await query(`
      SELECT e.*, d.name AS department_name, w.name AS ward_name
      FROM employees e
      LEFT JOIN departments d ON e.department_id = d.id
      LEFT JOIN wards w ON e.maintained_ward_id = w.id
      ORDER BY e.id
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/employees', async (req, res) => {
  const p = req.body;
  try {
    const r = await query(
      `INSERT INTO employees 
      (full_name, gender, dob, phone, email, address, city, state, pincode, department_id, designation, salary, joining_date, maintained_ward_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.full_name, p.gender || null, p.dob || null, p.phone || null, p.email || null,
        p.address || null, p.city || null, p.state || null, p.pincode || null,
        p.department_id || null, p.designation || null, p.salary || null, p.joining_date || null,
        p.maintained_ward_id || null
      ]
    );
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/employees/:id', async (req, res) => {
  const id = req.params.id;
  const p = req.body;
  try {
    await query(
      `UPDATE employees SET full_name=?, gender=?, dob=?, phone=?, email=?, address=?, city=?, state=?, pincode=?, department_id=?, designation=?, salary=?, joining_date=?, maintained_ward_id=? WHERE id=?`,
      [
        p.full_name, p.gender || null, p.dob || null, p.phone || null, p.email || null,
        p.address || null, p.city || null, p.state || null, p.pincode || null,
        p.department_id || null, p.designation || null, p.salary || null, p.joining_date || null, p.maintained_ward_id || null, id
      ]
    );
    const rows = await query('SELECT e.*, d.name AS department_name, w.name AS ward_name FROM employees e LEFT JOIN departments d ON e.department_id=d.id LEFT JOIN wards w ON e.maintained_ward_id = w.id WHERE e.id=?', [id]);
    res.json({ success: true, employee: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/employees/:id', async (req, res) => {
  try {
    await query('DELETE FROM employees WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Vehicles ---------------- */
app.get('/api/vehicles', async (req, res) => {
  try {
    const rows = await query(`
      SELECT v.*, d.name AS department_name
      FROM vehicles v
      LEFT JOIN departments d ON v.assigned_department_id = d.id
      ORDER BY v.id
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/vehicles', async (req, res) => {
  const { registration_number, type, model, capacity, assigned_department_id } = req.body;
  try {
    const r = await query(
      `INSERT INTO vehicles (registration_number, type, model, capacity, assigned_department_id) VALUES (?, ?, ?, ?, ?)`,
      [registration_number, type || null, model || null, capacity || null, assigned_department_id || null]
    );
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/vehicles/:id', async (req, res) => {
  const id = req.params.id;
  const p = req.body;
  try {
    await query(`UPDATE vehicles SET registration_number=?, type=?, model=?, capacity=?, assigned_department_id=? WHERE id=?`,
      [p.registration_number, p.type || null, p.model || null, p.capacity || null, p.assigned_department_id || null, id]);
    const rows = await query('SELECT v.*, d.name AS department_name FROM vehicles v LEFT JOIN departments d ON v.assigned_department_id=d.id WHERE v.id=?', [id]);
    res.json({ success: true, vehicle: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/vehicles/:id', async (req, res) => {
  try {
    await query('DELETE FROM vehicles WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Projects ---------------- */
app.get('/api/projects', async (req, res) => {
  try {
    const rows = await query(`
      SELECT p.*, d.name AS lead_department
      FROM projects p
      LEFT JOIN departments d ON p.lead_department_id = d.id
      ORDER BY p.id
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects', async (req, res) => {
  const { title, type, description, budget, start_date, end_date, lead_department_id, status } = req.body;
  try {
    const r = await query(
      `INSERT INTO projects (title, type, description, budget, start_date, end_date, lead_department_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, type || null, description || null, budget || null, start_date || null, end_date || null, lead_department_id || null, status || 'planned']
    );
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/projects/:id', async (req, res) => {
  const id = req.params.id;
  const p = req.body;
  try {
    await query(
      `UPDATE projects SET title=?, type=?, description=?, budget=?, start_date=?, end_date=?, lead_department_id=?, status=? WHERE id=?`,
      [p.title, p.type || null, p.description || null, p.budget || null, p.start_date || null, p.end_date || null, p.lead_department_id || null, p.status || 'planned', id]
    );
    const rows = await query('SELECT p.*, d.name AS lead_department FROM projects p LEFT JOIN departments d ON p.lead_department_id=d.id WHERE p.id=?', [id]);
    res.json({ success: true, project: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/projects/:id', async (req, res) => {
  try {
    await query('DELETE FROM projects WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Contractors ---------------- */
/* Now contractors return project_title (if linked) and accept project_id in POST/PUT */
app.get('/api/contractors', async (req, res) => {
  try {
    const rows = await query(`
      SELECT c.*, d.name AS department_name, p.title AS project_title
      FROM contractors c
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN projects p ON c.project_id = p.id
      ORDER BY c.id
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/contractors', async (req, res) => {
  const p = req.body;
  try {
    // basic validation: project_id presence (frontend enforces it)
    // you can relax this if project assignment is optional
    if (!p.project_id) {
      return res.status(400).json({ error: 'project_id is required' });
    }

    const r = await query(
      `INSERT INTO contractors (name, company_name, contact_phone, contact_email, specialty, department_id, status, address, city, state, pincode, contract_start, contract_end, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.name,
        p.company_name || null,
        p.contact_phone || null,
        p.contact_email || null,
        p.specialty || 'general',
        p.department_id || null,
        p.status || 'active',
        p.address || null,
        p.city || null,
        p.state || null,
        p.pincode || null,
        p.contract_start || null,
        p.contract_end || null,
        p.project_id || null
      ]
    );
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/contractors/:id', async (req, res) => {
  const id = req.params.id;
  const p = req.body;
  try {
    // optional enforce project_id presence for update as well
    if (!p.project_id) {
      return res.status(400).json({ error: 'project_id is required' });
    }

    await query(
      `UPDATE contractors SET name=?, company_name=?, contact_phone=?, contact_email=?, address=?, city=?, state=?, pincode=?, specialty=?, department_id=?, contract_start=?, contract_end=?, status=?, project_id=? WHERE id=?`,
      [p.name, p.company_name || null, p.contact_phone || null, p.contact_email || null, p.address || null, p.city || null, p.state || null, p.pincode || null, p.specialty || 'general', p.department_id || null, p.contract_start || null, p.contract_end || null, p.status || 'active', p.project_id || null, id]
    );
    const rows = await query(`
      SELECT c.*, p.title AS project_title
      FROM contractors c
      LEFT JOIN projects p ON c.project_id = p.id
      WHERE c.id=?
    `, [id]);
    res.json({ success: true, contractor: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/contractors/:id', async (req, res) => {
  try {
    await query('DELETE FROM contractors WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Wards ---------------- */
app.get('/api/wards', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM wards ORDER BY id');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wards', async (req, res) => {
  const { name, code, area_description } = req.body;
  try {
    const r = await query('INSERT INTO wards (name, code, area_description) VALUES (?, ?, ?)', [name, code || null, area_description || null]);
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/wards/:id', async (req, res) => {
  const id = req.params.id;
  const { name, code, area_description } = req.body;
  try {
    await query('UPDATE wards SET name=?, code=?, area_description=? WHERE id=?', [name, code || null, area_description || null, id]);
    const rows = await query('SELECT * FROM wards WHERE id=?', [id]);
    res.json({ success: true, ward: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/wards/:id', async (req, res) => {
  try {
    await query('DELETE FROM wards WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Vehicle ⇄ Ward Assignments ---------------- */
/* POST create assignment (with overlap check for same vehicle) */
app.post('/api/assignments', async (req, res) => {
  const { vehicle_id, ward_id, start_datetime, end_datetime, notes } = req.body;
  try {
    if (!vehicle_id || !ward_id || !start_datetime || !end_datetime) {
      return res.status(400).json({ error: 'vehicle_id, ward_id, start_datetime and end_datetime are required' });
    }
    const start = new Date(start_datetime);
    const end = new Date(end_datetime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
      return res.status(400).json({ error: 'Invalid start_datetime/end_datetime' });
    }

    // Overlap check: same vehicle cannot have overlapping assignment
    const overlapRows = await query(
      `SELECT COUNT(*) AS cnt FROM vehicle_ward_assignments
       WHERE vehicle_id = ?
         AND NOT (end_datetime <= ? OR start_datetime >= ?)`,
      [vehicle_id, start_datetime, end_datetime]
    );
    if (overlapRows && overlapRows[0] && overlapRows[0].cnt > 0) {
      return res.status(409).json({ error: 'Vehicle already assigned during the requested time (overlap)' });
    }

    const r = await query(
      `INSERT INTO vehicle_ward_assignments (vehicle_id, ward_id, start_datetime, end_datetime, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [vehicle_id, ward_id, start_datetime, end_datetime, notes || null]
    );
    res.json({ success: true, id: r.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

/* GET assignments (optional filters: vehicle_id, ward_id) */
app.get('/api/assignments', async (req, res) => {
  try {
    const { vehicle_id, ward_id } = req.query;
    let sql = `
      SELECT a.*, v.registration_number, v.type AS vehicle_type, w.name AS ward_name
      FROM vehicle_ward_assignments a
      LEFT JOIN vehicles v ON a.vehicle_id = v.id
      LEFT JOIN wards w ON a.ward_id = w.id
    `;
    const params = [];
    const filters = [];
    if (vehicle_id) { filters.push('a.vehicle_id = ?'); params.push(vehicle_id); }
    if (ward_id) { filters.push('a.ward_id = ?'); params.push(ward_id); }
    if (filters.length) sql += ' WHERE ' + filters.join(' AND ');
    sql += ' ORDER BY a.start_datetime DESC';
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* DELETE assignment */
app.delete('/api/assignments/:id', async (req, res) => {
  try {
    await query('DELETE FROM vehicle_ward_assignments WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* ---------------- Start server ---------------- */
const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Backend running at http://localhost:${port}`));
