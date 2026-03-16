/**
 * CareLink – Node.js / Express Backend
 * Database : SQLite via better-sqlite3 (no async needed!)
 *
 * Start:  node server.js
 *         (or: node --watch server.js  for auto-restart on save)
 *
 * App  : http://localhost:8000
 * API  : http://localhost:8000/api/...
 */

const express  = require('express');
const path     = require('path');
const Database = require('better-sqlite3');

const app  = express();
const PORT = 8000;

// ── Database ────────────────────────────────────────────
const db = new Database(path.join(__dirname, 'carelink.db'));
db.pragma('journal_mode = WAL');   // faster writes
db.pragma('foreign_keys = ON');    // enforce FK constraints

// ── Middleware ──────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

// CORS – allow any origin (fine for local use)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ════════════════════════════════════════════════════════
// CREATE TABLES
// ════════════════════════════════════════════════════════
db.exec(`
  CREATE TABLE IF NOT EXISTS hospitals (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    name    TEXT NOT NULL,
    address TEXT NOT NULL,
    phone   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    hid     INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
    name    TEXT NOT NULL,
    spec    TEXT NOT NULL,
    status  TEXT NOT NULL DEFAULT 'on-duty',
    sched   TEXT NOT NULL DEFAULT '',
    resume  TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS users (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    role     TEXT NOT NULL DEFAULT 'user',
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    name     TEXT NOT NULL,
    email    TEXT NOT NULL DEFAULT '',
    phone    TEXT NOT NULL DEFAULT '',
    dob      TEXT NOT NULL DEFAULT '',
    blood    TEXT NOT NULL DEFAULT 'O+',
    addr     TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    uid     INTEGER NOT NULL REFERENCES users(id)     ON DELETE CASCADE,
    did     INTEGER NOT NULL REFERENCES doctors(id)   ON DELETE CASCADE,
    hid     INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
    patient TEXT NOT NULL,
    date    TEXT NOT NULL,
    time    TEXT NOT NULL,
    type    TEXT NOT NULL,
    status  TEXT NOT NULL DEFAULT 'pending',
    notes   TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS messages (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    from_uid  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    to_uid    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_name TEXT NOT NULL DEFAULT 'Admin',
    subject   TEXT NOT NULL DEFAULT '',
    body      TEXT NOT NULL DEFAULT '',
    read      INTEGER NOT NULL DEFAULT 0,
    sent_at   TEXT NOT NULL DEFAULT ''
  );
`);

// ════════════════════════════════════════════════════════
// SEED DEFAULT DATA (runs only when DB is empty)
// ════════════════════════════════════════════════════════
const seedDB = db.transaction(() => {
  const count = db.prepare('SELECT COUNT(*) as n FROM hospitals').get().n;
  if (count > 0) return; // already seeded

  // Hospitals
  const ih = db.prepare('INSERT INTO hospitals (id,name,address,phone) VALUES (?,?,?,?)');
  ih.run(1,'Marian Hospital Inc.','Brgy. Tagapo, Santa Rosa, Philippines, 4026','0917-825-2335');
  ih.run(2,'Santa Rosa Community Hospital','Cattleya St, LM Subdivision, Market Area, City of Santa Rosa Laguna','0950-666-8525');
  ih.run(3,'New Sinai MDI Hospital','National Highway, City of Santa Rosa Laguna','(049) 508-1049');

  // Doctors
  const id = db.prepare('INSERT INTO doctors (id,hid,name,spec,status,sched,resume) VALUES (?,?,?,?,?,?,?)');
  id.run(1,1,'Dr. Ma. Cristy Adalink','Physical Therapist','on-duty','8:00 AM – 11:00 AM','');
  id.run(2,1,'Dr. Jamaica Gerarman','Physician','on-duty','10:00 AM – 4:00 PM','');
  id.run(3,1,'Dr. John Fred Opinga','Radiologist','on-duty','1:00 PM – 2:30 PM','');
  id.run(4,1,'Dr. Winshield Redulla','General Medicine','on-duty','2:00 PM – 4:00 PM','');
  id.run(5,1,'Dr. Coco Martin','Cardiologist','off-duty','8:00 AM – 11:00 AM','March 5, 2026');
  id.run(6,1,'Dr. Spongebob Sqr','Neurologist','off-duty','8:00 AM – 11:00 AM','March 5, 2026');
  id.run(7,1,'Dr. Leo Atienza','Pulmonologist','off-duty','8:00 AM – 11:00 AM','March 5, 2026');
  id.run(8,1,'Dr. Mel Tiangco','Pathologist','off-duty','8:00 AM – 11:00 AM','March 5, 2026');
  id.run(9,2,'Dr. Ana Santos','Pediatrician','on-duty','9:00 AM – 1:00 PM','');
  id.run(10,2,'Dr. Rico Fernandez','Orthopedic Surgeon','on-duty','2:00 PM – 5:00 PM','');
  id.run(11,3,'Dr. Maria Cruz','Dermatologist','on-duty','8:00 AM – 12:00 PM','');
  id.run(12,3,'Dr. Ben Reyes','Ophthalmologist','off-duty','1:00 PM – 4:00 PM','March 10, 2026');

  // Users
  const iu = db.prepare('INSERT INTO users (id,role,username,password,name,email,blood) VALUES (?,?,?,?,?,?,?)');
  iu.run(1,'admin','admin','admin123','Admin User','admin@carelink.ph','O+');
  iu.run(2,'user','yael','user123','Yael Amari','yael@example.com','O+');
  iu.run(3,'user','john','user123','John Dela Cruz','john@example.com','A+');

  // Appointments
  const ia = db.prepare('INSERT INTO appointments (id,uid,did,hid,patient,date,time,type,status,notes) VALUES (?,?,?,?,?,?,?,?,?,?)');
  ia.run(1,2,1,1,'Yael Amari','2024-12-20','9:00 AM','Surgery','confirmed','Pre-op consultation');
  ia.run(2,2,5,1,'Yael Amari','2024-12-22','10:00 AM','Therapy','confirmed','Follow-up therapy');
  ia.run(3,3,9,2,'John Dela Cruz','2026-03-15','9:00 AM','Checkup','pending','Annual checkup');

  // Messages
  const im = db.prepare('INSERT INTO messages (id,to_uid,from_name,body,sent_at,read) VALUES (?,?,?,?,?,?)');
  im.run(1,2,'Dr. Alfredo Torres',"You automatically lose the chances you don't take.",'1 min ago',0);
  im.run(2,2,'Dr. Ana Santos','Your test results are ready for review. Please schedule a follow-up.','5 min ago',0);
  im.run(3,3,'CareLink System','Your appointment on March 15 is confirmed.','1 hr ago',1);
});

seedDB();

// ════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════
const ok  = (res, data, status=200) => res.status(status).json(data);
const err = (res, msg, status=400) => res.status(status).json({ detail: msg });

// ════════════════════════════════════════════════════════
// SERVER-SENT EVENTS — real-time push to all clients
// ════════════════════════════════════════════════════════
const clients = new Set();

// Each browser connects here and keeps the connection open
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering if behind proxy
  res.flushHeaders();

  // Send a heartbeat immediately so the browser knows it's connected
  res.write('event: connected\ndata: ok\n\n');

  clients.add(res);
  console.log(`  [SSE] Client connected  (${clients.size} online)`);

  // Heartbeat every 25s to keep connection alive through proxies/firewalls
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 25000);

  // Clean up when client disconnects
  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
    console.log(`  [SSE] Client disconnected (${clients.size} online)`);
  });
});

// Call this after any write operation to push an update to everyone
function broadcast(event, data = {}) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of clients) {
    try { client.write(payload); } catch(e) { clients.delete(client); }
  }
  if (clients.size > 0)
    console.log(`  [SSE] Broadcast "${event}" → ${clients.size} client(s)`);
}

// ════════════════════════════════════════════════════════
// AUTH
// ════════════════════════════════════════════════════════
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username=? AND password=?').get(username, password);
  if (!user) return err(res, 'Invalid credentials', 401);
  const { password: _, ...safe } = user; // strip password from response
  ok(res, safe);
});

// ════════════════════════════════════════════════════════
// HOSPITALS
// ════════════════════════════════════════════════════════
app.get('/api/hospitals', (req, res) => {
  ok(res, db.prepare('SELECT * FROM hospitals').all());
});

app.get('/api/hospitals/:id', (req, res) => {
  const h = db.prepare('SELECT * FROM hospitals WHERE id=?').get(req.params.id);
  h ? ok(res, h) : err(res, 'Not found', 404);
});

app.post('/api/hospitals', (req, res) => {
  const { name, address, phone } = req.body;
  if (!name || !address || !phone) return err(res, 'Fill all fields');
  const r = db.prepare('INSERT INTO hospitals (name,address,phone) VALUES (?,?,?)').run(name, address, phone);
  const h = db.prepare('SELECT * FROM hospitals WHERE id=?').get(r.lastInsertRowid);
  broadcast('hospitals_changed');
  ok(res, h, 201);
});

app.put('/api/hospitals/:id', (req, res) => {
  const { name, address, phone } = req.body;
  const r = db.prepare('UPDATE hospitals SET name=?,address=?,phone=? WHERE id=?').run(name, address, phone, req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('hospitals_changed');
  ok(res, db.prepare('SELECT * FROM hospitals WHERE id=?').get(req.params.id));
});

app.delete('/api/hospitals/:id', (req, res) => {
  const r = db.prepare('DELETE FROM hospitals WHERE id=?').run(req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('hospitals_changed');
  ok(res, { ok: true });
});

// ════════════════════════════════════════════════════════
// DOCTORS
// ════════════════════════════════════════════════════════
app.get('/api/doctors', (req, res) => {
  const { hid } = req.query;
  const rows = hid
    ? db.prepare('SELECT * FROM doctors WHERE hid=?').all(hid)
    : db.prepare('SELECT * FROM doctors').all();
  ok(res, rows);
});

app.get('/api/doctors/:id', (req, res) => {
  const d = db.prepare('SELECT * FROM doctors WHERE id=?').get(req.params.id);
  d ? ok(res, d) : err(res, 'Not found', 404);
});

app.post('/api/doctors', (req, res) => {
  const { hid, name, spec, status='on-duty', sched='', resume='' } = req.body;
  if (!name || !spec || !hid) return err(res, 'Fill required fields');
  const r = db.prepare('INSERT INTO doctors (hid,name,spec,status,sched,resume) VALUES (?,?,?,?,?,?)').run(hid,name,spec,status,sched,resume);
  broadcast('doctors_changed');
  ok(res, db.prepare('SELECT * FROM doctors WHERE id=?').get(r.lastInsertRowid), 201);
});

app.put('/api/doctors/:id', (req, res) => {
  const { hid, name, spec, status, sched, resume } = req.body;
  const r = db.prepare('UPDATE doctors SET hid=?,name=?,spec=?,status=?,sched=?,resume=? WHERE id=?')
    .run(hid,name,spec,status,sched,resume, req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('doctors_changed');
  ok(res, db.prepare('SELECT * FROM doctors WHERE id=?').get(req.params.id));
});

app.delete('/api/doctors/:id', (req, res) => {
  const r = db.prepare('DELETE FROM doctors WHERE id=?').run(req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('doctors_changed');
  ok(res, { ok: true });
});

// ════════════════════════════════════════════════════════
// APPOINTMENTS
// ════════════════════════════════════════════════════════
app.get('/api/appointments', (req, res) => {
  const { uid } = req.query;
  const rows = uid
    ? db.prepare('SELECT * FROM appointments WHERE uid=? ORDER BY id DESC').all(uid)
    : db.prepare('SELECT * FROM appointments ORDER BY id DESC').all();
  ok(res, rows);
});

app.get('/api/appointments/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM appointments WHERE id=?').get(req.params.id);
  a ? ok(res, a) : err(res, 'Not found', 404);
});

app.post('/api/appointments', (req, res) => {
  const { uid, did, hid, patient, date, time, type, status='pending', notes='' } = req.body;
  if (!uid||!did||!hid||!date) return err(res, 'Missing required fields');
  const r = db.prepare('INSERT INTO appointments (uid,did,hid,patient,date,time,type,status,notes) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(uid,did,hid,patient,date,time,type,status,notes);
  broadcast('appointments_changed');
  ok(res, db.prepare('SELECT * FROM appointments WHERE id=?').get(r.lastInsertRowid), 201);
});

app.patch('/api/appointments/:id/status', (req, res) => {
  const { status } = req.body;
  const r = db.prepare('UPDATE appointments SET status=? WHERE id=?').run(status, req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('appointments_changed');
  ok(res, db.prepare('SELECT * FROM appointments WHERE id=?').get(req.params.id));
});

app.delete('/api/appointments/:id', (req, res) => {
  const r = db.prepare('DELETE FROM appointments WHERE id=?').run(req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('appointments_changed');
  ok(res, { ok: true });
});

// ════════════════════════════════════════════════════════
// USERS
// ════════════════════════════════════════════════════════
app.get('/api/users', (req, res) => {
  const rows = db.prepare("SELECT * FROM users").all();
  ok(res, rows.map(u => { const {password,...s}=u; return s; }));
});

app.get('/api/users/:id', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!u) return err(res, 'Not found', 404);
  const { password, ...safe } = u;
  ok(res, safe);
});

app.post('/api/users', (req, res) => {
  const { role='user', username, password, name, email='', phone='', dob='', blood='O+', addr='' } = req.body;
  if (!username||!password||!name) return err(res, 'Fill required fields');
  if (password.length < 4) return err(res, 'Password must be at least 4 characters');
  const exists = db.prepare('SELECT id FROM users WHERE username=?').get(username);
  if (exists) return err(res, 'Username already taken');
  const r = db.prepare('INSERT INTO users (role,username,password,name,email,phone,dob,blood,addr) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(role,username,password,name,email,phone,dob,blood,addr);
  const { password: _, ...safe } = db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid);
  broadcast('users_changed');
  ok(res, safe, 201);
});

app.put('/api/users/:id', (req, res) => {
  const { name, username, email='', phone='', dob='', blood='O+', addr='', role, password } = req.body;
  const existing = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!existing) return err(res, 'Not found', 404);
  // Check username uniqueness if changed
  if (username && username !== existing.username) {
    const clash = db.prepare('SELECT id FROM users WHERE username=? AND id!=?').get(username, req.params.id);
    if (clash) return err(res, 'Username already taken');
  }
  const finalUsername = username || existing.username;
  const finalRole     = role     || existing.role;
  const finalPassword = (password && password.trim()) ? password.trim() : existing.password;
  db.prepare('UPDATE users SET name=?,username=?,email=?,phone=?,dob=?,blood=?,addr=?,role=?,password=? WHERE id=?')
    .run(name||existing.name, finalUsername, email, phone, dob, blood, addr, finalRole, finalPassword, req.params.id);
  const { password: _, ...safe } = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  broadcast('users_changed');
  ok(res, safe);
});

app.delete('/api/users/:id', (req, res) => {
  const u = db.prepare('SELECT id FROM users WHERE id=?').get(req.params.id);
  if (!u) return err(res, 'Not found', 404);
  // Delete related records manually (in case FK cascade misses anything)
  db.prepare('DELETE FROM appointments WHERE uid=?').run(req.params.id);
  db.prepare('UPDATE messages SET from_uid=NULL WHERE from_uid=?').run(req.params.id);
  db.prepare('DELETE FROM messages WHERE to_uid=?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  broadcast('users_changed');
  broadcast('appointments_changed');
  ok(res, { ok: true });
});

// ════════════════════════════════════════════════════════
// MESSAGES
// ════════════════════════════════════════════════════════
app.get('/api/messages', (req, res) => {
  const { to_uid } = req.query;
  const rows = to_uid
    ? db.prepare('SELECT * FROM messages WHERE to_uid=? ORDER BY id DESC').all(to_uid)
    : db.prepare('SELECT * FROM messages ORDER BY id DESC').all();
  ok(res, rows);
});

app.post('/api/messages', (req, res) => {
  const { from_uid=null, to_uid, from_name='Admin', subject='', body='', sent_at='' } = req.body;
  if (!to_uid) return err(res, 'to_uid required');
  const now = sent_at || new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
  const r = db.prepare('INSERT INTO messages (from_uid,to_uid,from_name,subject,body,sent_at,read) VALUES (?,?,?,?,?,?,0)')
    .run(from_uid,to_uid,from_name,subject,body,'Sent at '+now);
  const msg = db.prepare('SELECT * FROM messages WHERE id=?').get(r.lastInsertRowid);
  // Only notify the recipient (targeted event with their uid)
  broadcast('messages_changed', { to_uid });
  ok(res, msg, 201);
});

app.patch('/api/messages/:id/read', (req, res) => {
  const r = db.prepare('UPDATE messages SET read=1 WHERE id=?').run(req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('messages_changed', {});
  ok(res, db.prepare('SELECT * FROM messages WHERE id=?').get(req.params.id));
});

app.delete('/api/messages/:id', (req, res) => {
  const r = db.prepare('DELETE FROM messages WHERE id=?').run(req.params.id);
  if (!r.changes) return err(res, 'Not found', 404);
  broadcast('messages_changed', {});
  ok(res, { ok: true });
});

// ════════════════════════════════════════════════════════
// SEARCH
// ════════════════════════════════════════════════════════
app.get('/api/search', (req, res) => {
  const q = `%${(req.query.q||'').toLowerCase()}%`;
  ok(res, {
    hospitals:    db.prepare("SELECT id,name FROM hospitals WHERE lower(name) LIKE ?").all(q),
    doctors:      db.prepare("SELECT id,name,spec,hid,status FROM doctors WHERE lower(name) LIKE ? OR lower(spec) LIKE ?").all(q,q),
    appointments: db.prepare("SELECT id,patient,type,status FROM appointments WHERE lower(patient) LIKE ? OR lower(type) LIKE ?").all(q,q),
  });
});

// ════════════════════════════════════════════════════════
// SERVE FRONTEND for any unmatched route
// ════════════════════════════════════════════════════════
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// ════════════════════════════════════════════════════════
// START
// ════════════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║      CareLink Node.js Backend        ║');
  console.log('  ╠══════════════════════════════════════╣');
  console.log(`  ║  App  →  http://localhost:${PORT}       ║`);
  console.log(`  ║  API  →  http://localhost:${PORT}/api   ║`);
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
