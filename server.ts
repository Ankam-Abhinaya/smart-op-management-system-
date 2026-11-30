import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  signToken,
  verifyPassword,
  type UserRole,
} from './server/auth.ts';
import { db, getOffsetDateString, getTodayDateString, initDatabase } from './server/db.ts';
import { addSseClient, broadcastQueueEvent } from './server/sse.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

interface UserRow {
  id: number;
  role: UserRole;
  name: string;
  email: string | null;
  mobile: string | null;
  password_hash: string | null;
  age: number | null;
  gender: string | null;
  blood_group: string | null;
  address: string | null;
  preferred_language: string;
  created_at: string;
}

function sanitizeUser(user: UserRow, doctorId: number | null = null) {
  return {
    id: user.id,
    patientHealthId: user.role === 'patient' ? `PRN-${String(user.id).padStart(5, '0')}` : null,
    role: user.role,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    age: user.age,
    gender: user.gender,
    bloodGroup: user.blood_group,
    address: user.address,
    preferredLanguage: user.preferred_language,
    doctorId,
    createdAt: user.created_at,
  };
}

function createNotification(params: {
  userId: number;
  appointmentId?: number | null;
  type: string;
  title: string;
  message: string;
  smsSentTo?: string | null;
}) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO notifications (user_id, appointment_id, type, title, message, sms_sent_to, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    params.userId,
    params.appointmentId ?? null,
    params.type,
    params.title,
    params.message,
    params.smsSentTo ?? null,
    now
  );
  broadcastQueueEvent({ type: 'notification_created' });
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getDoctorIdForUser(userId: number): number | null {
  const row = db.prepare('SELECT id FROM doctors WHERE user_id = ?').get(userId) as { id: number } | undefined;
  return row ? row.id : null;
}

// Health & Real-time SSE
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', date: getTodayDateString() });
});

app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`);
  addSseClient(res);
});

// ========================
// AUTHENTICATION ROUTES
// ========================

app.get('/api/auth/admin-status', (_req, res) => {
  const envPasscode = getEnvAdminPasscode();
  const adminRow = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND password_hash IS NOT NULL LIMIT 1")
    .get() as { id: number } | undefined;
  res.json({
    hasAdmin: Boolean(adminRow),
    envPasscodeConfigured: envPasscode.length > 0,
  });
});

app.post('/api/auth/admin-bootstrap', (req, res) => {
  const envPasscode = getEnvAdminPasscode();
  if (envPasscode.length > 0) {
    res.status(403).json({ error: 'Admin passcode is configured via environment settings.' });
    return;
  }
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND password_hash IS NOT NULL LIMIT 1")
    .get();
  if (existingAdmin) {
    res.status(409).json({ error: 'Initial admin account has already been claimed.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const preferredLanguage = typeof req.body?.preferredLanguage === 'string' ? req.body.preferredLanguage : 'en';

  if (name.length < 2 || !email.includes('@') || mobile.length < 8 || password.length < 6) {
    res.status(400).json({ error: 'Provide valid admin name, email, mobile number, and password (6+ chars).' });
    return;
  }

  const dup = db.prepare('SELECT id FROM users WHERE email = ? OR mobile = ?').get(email, mobile);
  if (dup) {
    res.status(409).json({ error: 'Email or mobile is already registered to another account.' });
    return;
  }

  const now = new Date().toISOString();
  const hash = hashPassword(password);
  const result = db.prepare(`
    INSERT INTO users (role, name, email, mobile, password_hash, preferred_language, created_at)
    VALUES ('admin', ?, ?, ?, ?, ?, ?)
  `).run(name, email, mobile, hash, preferredLanguage, now);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid)) as UserRow;
  const token = signToken({ userId: user.id, role: 'admin', doctorId: null });
  res.status(201).json({ token, user: sanitizeUser(user, null) });
});

app.get('/api/auth/doctors-unclaimed', (_req, res) => {
  const rows = db.prepare(`
    SELECT d.id as doctorId, d.name, dep.name as departmentName
    FROM doctors d
    JOIN users u ON u.id = d.user_id
    JOIN departments dep ON dep.id = d.department_id
    WHERE u.password_hash IS NULL
    ORDER BY d.id ASC
  `).all();
  res.json(rows);
});

app.post('/api/auth/doctor-activate', (req, res) => {
  const doctorId = Number(req.body?.doctorId);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!Number.isInteger(doctorId) || doctorId <= 0 || password.length < 6) {
    res.status(400).json({ error: 'Select a doctor profile and enter a password of at least 6 characters.' });
    return;
  }

  const row = db.prepare(`
    SELECT u.*, d.id as doc_id
    FROM doctors d
    JOIN users u ON u.id = d.user_id
    WHERE d.id = ?
  `).get(doctorId) as (UserRow & { doc_id: number }) | undefined;

  if (!row) {
    res.status(404).json({ error: 'Doctor account not found.' });
    return;
  }
  if (row.password_hash !== null) {
    res.status(409).json({ error: 'This doctor account is already activated. Please sign in with your password.' });
    return;
  }

  const hash = hashPassword(password);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, row.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(row.id) as UserRow;
  const token = signToken({ userId: updated.id, role: 'doctor', doctorId: row.doc_id });
  res.json({ token, user: sanitizeUser(updated, row.doc_id) });
});

app.post('/api/auth/register', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const age = Number(req.body?.age);
  const gender = typeof req.body?.gender === 'string' ? req.body.gender.trim() : 'Other';
  const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const bloodGroup = typeof req.body?.bloodGroup === 'string' ? req.body.bloodGroup.trim() : '';
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const preferredLanguage = typeof req.body?.preferredLanguage === 'string' ? req.body.preferredLanguage : 'en';

  if (name.length < 2 || !Number.isFinite(age) || age < 0 || age > 120 || mobile.length < 8 || password.length < 6) {
    res.status(400).json({ error: 'Please provide valid name, age, mobile number (8+ digits), and password (6+ chars).' });
    return;
  }
  if (email && !email.includes('@')) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const cleanEmail = email || null;
  const existing = db
    .prepare('SELECT id FROM users WHERE mobile = ? OR (email IS NOT NULL AND email = ?)')
    .get(mobile, cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this mobile number or email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const hash = hashPassword(password);
  const result = db.prepare(`
    INSERT INTO users (role, name, email, mobile, password_hash, age, gender, blood_group, address, preferred_language, created_at)
    VALUES ('patient', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(name, cleanEmail, mobile, hash, Math.round(age), gender, bloodGroup, address, preferredLanguage, now);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid)) as UserRow;
  createNotification({
    userId: user.id,
    type: 'confirmation',
    title: 'Welcome to PranaOP',
    message: `Your patient account is registered. SMS alerts are enabled for ${mobile}.`,
    smsSentTo: mobile,
  });

  const token = signToken({ userId: user.id, role: 'patient', doctorId: null });
  res.status(201).json({ token, user: sanitizeUser(user, null) });
});

app.post('/api/auth/login', (req, res) => {
  const role = req.body?.role as UserRole;
  const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!['patient', 'doctor', 'admin'].includes(role)) {
    res.status(400).json({ error: 'Invalid role selected.' });
    return;
  }

  // Optional env passcode override for Admin
  if (role === 'admin') {
    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0 && password === envPasscode) {
      let adminUser = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as UserRow | undefined;
      if (!adminUser) {
        const now = new Date().toISOString();
        const r = db.prepare(`
          INSERT INTO users (role, name, email, mobile, password_hash, preferred_language, created_at)
          VALUES ('admin', 'Hospital Administrator', ?, NULL, ?, 'en', ?)
        `).run(identifier.includes('@') ? identifier : 'admin@pranaop.org', hashPassword(password), now);
        adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(r.lastInsertRowid)) as UserRow;
      }
      const token = signToken({ userId: adminUser.id, role: 'admin', doctorId: null });
      res.json({ token, user: sanitizeUser(adminUser, null) });
      return;
    }
  }

  if (!identifier || !password) {
    res.status(400).json({ error: 'Please enter your mobile/email and password.' });
    return;
  }

  const user = db.prepare(`
    SELECT * FROM users
    WHERE role = ? AND (LOWER(COALESCE(email, '')) = ? OR mobile = ?)
    LIMIT 1
  `).get(role, identifier, identifier) as UserRow | undefined;

  if (!user) {
    res.status(401).json({ error: 'No matching account found for this role.' });
    return;
  }

  if (!user.password_hash) {
    res.status(401).json({
      error:
        role === 'doctor'
          ? 'Doctor portal password not yet activated. Use First-Time Doctor Activation below.'
          : 'Password not set for this account. Use Forgot Password to set one.',
    });
    return;
  }

  if (!verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Incorrect password. Please try again.' });
    return;
  }

  const doctorId = role === 'doctor' ? getDoctorIdForUser(user.id) : null;
  const token = signToken({ userId: user.id, role: user.role, doctorId });
  res.json({ token, user: sanitizeUser(user, doctorId) });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const role = req.body?.role as UserRole;
  const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().toLowerCase() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!['patient', 'doctor', 'admin'].includes(role) || !mobile || !name || newPassword.length < 6) {
    res.status(400).json({ error: 'Provide role, registered name, mobile number, and a new password (6+ chars).' });
    return;
  }

  const user = db.prepare(`
    SELECT * FROM users
    WHERE role = ? AND mobile = ?
    LIMIT 1
  `).get(role, mobile) as UserRow | undefined;

  if (!user) {
    res.status(404).json({ error: 'No account matched those verification details.' });
    return;
  }

  const matchesName = user.name.trim().toLowerCase() === name;
  const matchesEmail = !user.email || (email && user.email.trim().toLowerCase() === email);
  if (!matchesName || !matchesEmail) {
    res.status(403).json({ error: 'Verification failed. Name, mobile, and email must match the registered account.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
  createNotification({
    userId: user.id,
    type: 'sms',
    title: 'Password Reset Successful',
    message: `Your PranaOP password was updated successfully.`,
    smsSentTo: user.mobile,
  });
  res.json({ success: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.userId) as UserRow | undefined;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const doctorId = user.role === 'doctor' ? getDoctorIdForUser(user.id) : null;
  res.json({ user: sanitizeUser(user, doctorId) });
});

app.patch('/api/auth/language', requireAuth, (req, res) => {
  const lang = typeof req.body?.language === 'string' ? req.body.language : 'en';
  if (!['en', 'te', 'hi', 'ta', 'kn'].includes(lang)) {
    res.status(400).json({ error: 'Unsupported language' });
    return;
  }
  db.prepare('UPDATE users SET preferred_language = ? WHERE id = ?').run(lang, req.user!.userId);
  res.json({ success: true, preferredLanguage: lang });
});

// ========================
// CATALOG: DEPARTMENTS & DOCTORS
// ========================

app.get('/api/departments', optionalAuth, (req, res) => {
  const today = getTodayDateString();
  const includeInactive = req.user?.role === 'admin' && req.query.all === '1';
  const rows = db.prepare(`
    SELECT dep.*,
      (SELECT COUNT(*) FROM doctors d WHERE d.department_id = dep.id AND d.is_available = 1) as doctorCount,
      (SELECT COUNT(*) FROM appointments a WHERE a.department_id = dep.id AND a.appointment_date = ? AND a.status IN ('waiting', 'consulting', 'pending')) as waitingToday
    FROM departments dep
    ${includeInactive ? '' : 'WHERE dep.is_active = 1'}
    ORDER BY dep.id ASC
  `).all(today);
  res.json(rows);
});

app.get('/api/doctors', (req, res) => {
  const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : getTodayDateString();
  const departmentId = req.query.departmentId ? Number(req.query.departmentId) : null;

  const docs = db.prepare(`
    SELECT d.*, dep.name as departmentName, dep.code as departmentCode, dep.floor_wing as floorWing,
      u.email as doctorEmail, u.mobile as doctorMobile
    FROM doctors d
    JOIN departments dep ON dep.id = d.department_id
    LEFT JOIN users u ON u.id = d.user_id
    ${departmentId ? 'WHERE d.department_id = ?' : ''}
    ORDER BY d.id ASC
  `).all(...(departmentId ? [departmentId] : [])) as Array<Record<string, unknown>>;

  const bookedRows = db.prepare(`
    SELECT doctor_id, time_slot, status
    FROM appointments
    WHERE appointment_date = ? AND status IN ('pending', 'waiting', 'consulting')
  `).all(date) as Array<{ doctor_id: number; time_slot: string; status: string }>;

  const bookedByDoctor = new Map<number, string[]>();
  const waitingCountByDoctor = new Map<number, number>();
  for (const row of bookedRows) {
    const arr = bookedByDoctor.get(row.doctor_id) || [];
    arr.push(row.time_slot);
    bookedByDoctor.set(row.doctor_id, arr);
    waitingCountByDoctor.set(row.doctor_id, (waitingCountByDoctor.get(row.doctor_id) || 0) + 1);
  }

  const formatted = docs.map((d) => {
    let slots: string[] = [];
    try {
      slots = JSON.parse(String(d.slots_json || '[]'));
    } catch {
      slots = [];
    }
    const id = Number(d.id);
    return {
      id,
      userId: d.user_id,
      departmentId: d.department_id,
      departmentName: d.departmentName,
      departmentCode: d.departmentCode,
      floorWing: d.floorWing,
      name: d.name,
      photoUrl: d.photo_url,
      qualification: d.qualification,
      specialization: d.specialization,
      experienceYears: d.experience_years,
      rating: d.rating,
      reviewsCount: d.reviews_count,
      hospitalName: d.hospital_name,
      hospitalAddress: d.hospital_address,
      consultationFee: d.consultation_fee,
      timings: d.timings,
      slots,
      bookedSlots: bookedByDoctor.get(id) || [],
      waitingCount: waitingCountByDoctor.get(id) || 0,
      avgConsultMinutes: d.avg_consult_minutes,
      isAvailable: Boolean(d.is_available),
      email: d.doctorEmail,
      mobile: d.doctorMobile,
    };
  });

  res.json(formatted);
});

// ========================
// LIVE QUEUE MANAGEMENT
// ========================

app.get('/api/queue', optionalAuth, (req, res) => {
  const doctorId = req.query.doctorId ? Number(req.query.doctorId) : null;
  const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : getTodayDateString();

  let targetDoctorId = doctorId;
  if (!targetDoctorId) {
    const firstDoc = db.prepare('SELECT id FROM doctors ORDER BY id ASC LIMIT 1').get() as { id: number } | undefined;
    targetDoctorId = firstDoc?.id || 1;
  }

  const doctor = db.prepare(`
    SELECT d.*, dep.name as departmentName, dep.floor_wing as floorWing
    FROM doctors d
    JOIN departments dep ON dep.id = d.department_id
    WHERE d.id = ?
  `).get(targetDoctorId) as Record<string, unknown> | undefined;

  if (!doctor) {
    res.status(404).json({ error: 'Doctor not found' });
    return;
  }

  const rows = db.prepare(`
    SELECT id, patient_id, doctor_id, department_id, patient_name, time_slot, token_number, queue_order, status, created_at
    FROM appointments
    WHERE doctor_id = ? AND appointment_date = ? AND status != 'cancelled'
    ORDER BY queue_order ASC, id ASC
  `).all(targetDoctorId, date) as Array<{
    id: number;
    patient_id: number;
    doctor_id: number;
    department_id: number;
    patient_name: string;
    time_slot: string;
    token_number: string;
    queue_order: number;
    status: string;
    created_at: string;
  }>;

  const maskName = (fullName: string, rowPatientId: number) => {
    if (req.user && (req.user.role === 'doctor' || req.user.role === 'admin' || req.user.userId === rowPatientId)) {
      return fullName;
    }
    const parts = fullName.split(' ');
    return parts.map((p) => (p.length > 1 ? `${p[0]}***` : p)).join(' ');
  };

  const formattedRows = rows.map((r) => ({
    id: r.id,
    tokenNumber: r.token_number,
    timeSlot: r.time_slot,
    queueOrder: r.queue_order,
    status: r.status,
    patientDisplay: maskName(r.patient_name, r.patient_id),
    isMine: Boolean(req.user && req.user.userId === r.patient_id),
  }));

  const currentlyConsulting = formattedRows.find((r) => r.status === 'consulting') || null;
  const waitingList = formattedRows.filter((r) => r.status === 'waiting' || r.status === 'pending');
  const nextToken = waitingList[0] || null;
  const completedList = formattedRows.filter((r) => r.status === 'completed');
  const skippedList = formattedRows.filter((r) => r.status === 'skipped');

  const avgMin = Number(doctor.avg_consult_minutes || 12);
  let myActiveEntry = null;
  let patientsAhead = 0;
  let myPosition = null;
  let estimatedWaitMinutes = 0;

  if (req.user) {
    const mine = formattedRows.find(
      (r) => r.isMine && (r.status === 'waiting' || r.status === 'pending' || r.status === 'consulting')
    );
    if (mine) {
      myActiveEntry = mine;
      if (mine.status === 'consulting') {
        patientsAhead = 0;
        myPosition = 1;
        estimatedWaitMinutes = 0;
      } else {
        const idx = waitingList.findIndex((w) => w.id === mine.id);
        const consultingExtra = currentlyConsulting ? 1 : 0;
        patientsAhead = (idx >= 0 ? idx : 0) + consultingExtra;
        myPosition = patientsAhead + 1;
        estimatedWaitMinutes = patientsAhead * avgMin;
      }
    }
  }

  res.json({
    date,
    doctor: {
      id: doctor.id,
      name: doctor.name,
      departmentName: doctor.departmentName,
      floorWing: doctor.floorWing,
      avgConsultMinutes: avgMin,
      isAvailable: Boolean(doctor.is_available),
    },
    currentlyConsulting,
    nextToken,
    waitingList,
    completedList,
    skippedList,
    myStatus: myActiveEntry
      ? {
          tokenNumber: myActiveEntry.tokenNumber,
          status: myActiveEntry.status,
          position: myPosition,
          patientsAhead,
          estimatedWaitMinutes,
        }
      : null,
    counts: {
      total: formattedRows.length,
      waiting: waitingList.length,
      completed: completedList.length,
      consulting: currentlyConsulting ? 1 : 0,
      skipped: skippedList.length,
    },
  });
});

// ========================
// PATIENT BOOKING & PAYMENTS
// ========================

app.post('/api/appointments/book', requireAuth, (req, res) => {
  const doctorId = Number(req.body?.doctorId);
  const appointmentDate = typeof req.body?.appointmentDate === 'string' ? req.body.appointmentDate.trim() : '';
  const timeSlot = typeof req.body?.timeSlot === 'string' ? req.body.timeSlot.trim() : '';
  const patientName = typeof req.body?.patientName === 'string' ? req.body.patientName.trim() : '';
  const patientAge = Number(req.body?.patientAge);
  const patientMobile = typeof req.body?.patientMobile === 'string' ? req.body.patientMobile.trim() : '';
  const symptoms = typeof req.body?.symptoms === 'string' ? req.body.symptoms.trim() : '';
  const paymentMethod = req.body?.paymentMethod as 'UPI' | 'Card' | 'NetBanking';
  const paymentDetail = typeof req.body?.paymentDetail === 'string' ? req.body.paymentDetail.trim() : '';

  if (
    !Number.isInteger(doctorId) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate) ||
    !timeSlot ||
    patientName.length < 2 ||
    !Number.isFinite(patientAge) ||
    patientAge < 0 ||
    patientAge > 120 ||
    patientMobile.length < 8 ||
    !['UPI', 'Card', 'NetBanking'].includes(paymentMethod)
  ) {
    res.status(400).json({ error: 'Please complete all appointment and payment details.' });
    return;
  }

  const doctor = db.prepare(`
    SELECT d.*, dep.name as departmentName, dep.code as departmentCode, dep.floor_wing as floorWing
    FROM doctors d
    JOIN departments dep ON dep.id = d.department_id
    WHERE d.id = ?
  `).get(doctorId) as {
    id: number;
    user_id: number | null;
    department_id: number;
    name: string;
    departmentName: string;
    departmentCode: string;
    floorWing: string;
    consultation_fee: number;
    avg_consult_minutes: number;
    is_available: number;
  } | undefined;

  if (!doctor || !doctor.is_available) {
    res.status(404).json({ error: 'Selected doctor is currently unavailable.' });
    return;
  }

  const platformFee = 20;
  const totalAmount = doctor.consultation_fee + platformFee;
  const nowIso = new Date().toISOString();

  const bookTx = db.transaction(() => {
    const conflict = db.prepare(`
      SELECT id FROM appointments
      WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ? AND status IN ('pending', 'waiting', 'consulting')
    `).get(doctorId, appointmentDate, timeSlot);

    if (conflict) {
      throw new Error('SLOT_TAKEN');
    }

    const maxOrderRow = db.prepare(`
      SELECT COALESCE(MAX(queue_order), 0) as maxOrder
      FROM appointments
      WHERE doctor_id = ? AND appointment_date = ?
    `).get(doctorId, appointmentDate) as { maxOrder: number };

    const queueOrder = maxOrderRow.maxOrder + 1;

    const totalCountRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 as nextId FROM appointments').get() as {
      nextId: number;
    };
    const tokenNumber = `OP-${doctor.departmentCode}-${String(totalCountRow.nextId).padStart(3, '0')}`;

    const apptResult = db.prepare(`
      INSERT INTO appointments (
        patient_id, doctor_id, department_id, patient_name, patient_age, patient_mobile,
        symptoms, appointment_date, time_slot, token_number, queue_order, status,
        payment_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'waiting', 'paid', ?, ?)
    `).run(
      req.user!.userId,
      doctor.id,
      doctor.department_id,
      patientName,
      Math.round(patientAge),
      patientMobile,
      symptoms || 'General outpatient consultation',
      appointmentDate,
      timeSlot,
      tokenNumber,
      queueOrder,
      nowIso,
      nowIso
    );

    const appointmentId = Number(apptResult.lastInsertRowid);
    const txnSuffix = `${Date.now().toString().slice(-6)}${String(appointmentId).padStart(3, '0')}`;
    const transactionId = `TXN-${appointmentDate.replace(/-/g, '')}-${txnSuffix}`;
    const receiptNumber = `REC-${appointmentDate.replace(/-/g, '')}-${String(appointmentId).padStart(4, '0')}`;

    db.prepare(`
      INSERT INTO payments (
        appointment_id, patient_id, amount, method, method_detail, transaction_id, receipt_number, status, paid_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'success', ?)
    `).run(
      appointmentId,
      req.user!.userId,
      totalAmount,
      paymentMethod,
      paymentDetail || paymentMethod,
      transactionId,
      receiptNumber,
      nowIso
    );

    const aheadCount = (
      db.prepare(`
        SELECT COUNT(*) as cnt FROM appointments
        WHERE doctor_id = ? AND appointment_date = ? AND status IN ('waiting', 'consulting', 'pending') AND id != ?
      `).get(doctor.id, appointmentDate, appointmentId) as { cnt: number }
    ).cnt;

    const estimatedWaitMinutes = aheadCount * doctor.avg_consult_minutes;

    return {
      appointmentId,
      tokenNumber,
      queueOrder,
      aheadCount,
      estimatedWaitMinutes,
      transactionId,
      receiptNumber,
    };
  });

  try {
    const booked = bookTx();

    // Notifications + SMS alerts
    createNotification({
      userId: req.user!.userId,
      appointmentId: booked.appointmentId,
      type: 'payment',
      title: 'Payment Successful',
      message: `Paid ₹${totalAmount} via ${paymentMethod}. Receipt ${booked.receiptNumber} (${booked.transactionId}) generated.`,
      smsSentTo: patientMobile,
    });
    createNotification({
      userId: req.user!.userId,
      appointmentId: booked.appointmentId,
      type: 'token',
      title: `OP Token ${booked.tokenNumber} Generated`,
      message: `Your token ${booked.tokenNumber} with ${doctor.name} (${doctor.departmentName}) is confirmed for ${appointmentDate} at ${timeSlot}. Est. wait: ${booked.estimatedWaitMinutes} mins.`,
      smsSentTo: patientMobile,
    });

    if (doctor.user_id) {
      createNotification({
        userId: doctor.user_id,
        appointmentId: booked.appointmentId,
        type: 'confirmation',
        title: `New Appointment · ${booked.tokenNumber}`,
        message: `${patientName} (${patientAge}y) booked ${timeSlot} on ${appointmentDate}.`,
      });
    }

    broadcastQueueEvent({ type: 'queue_updated', doctorId: doctor.id, appointmentDate });

    res.status(201).json({
      appointment: {
        id: booked.appointmentId,
        tokenNumber: booked.tokenNumber,
        doctorId: doctor.id,
        doctorName: doctor.name,
        departmentName: doctor.departmentName,
        floorWing: doctor.floorWing,
        appointmentDate,
        timeSlot,
        patientName,
        patientAge,
        patientMobile,
        symptoms,
        status: 'waiting',
        patientsAhead: booked.aheadCount,
        estimatedWaitMinutes: booked.estimatedWaitMinutes,
      },
      receipt: {
        receiptNumber: booked.receiptNumber,
        transactionId: booked.transactionId,
        amount: totalAmount,
        consultationFee: doctor.consultation_fee,
        platformFee,
        method: paymentMethod,
        methodDetail: paymentDetail || paymentMethod,
        paidAt: nowIso,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_TAKEN') {
      res.status(409).json({ error: 'This time slot was just booked. Please select another slot.' });
      return;
    }
    res.status(500).json({ error: 'Unable to complete booking. Please try again.' });
  }
});

app.get('/api/appointments/my', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT a.*,
      d.name as doctorName, d.qualification as doctorQualification, d.specialization as doctorSpecialization,
      d.photo_url as doctorPhoto, d.consultation_fee as consultationFee, d.avg_consult_minutes as avgConsultMinutes,
      d.hospital_name as hospitalName,
      dep.name as departmentName, dep.floor_wing as floorWing,
      p.receipt_number as receiptNumber, p.transaction_id as transactionId, p.amount as paidAmount,
      p.method as paymentMethod, p.method_detail as paymentDetail, p.paid_at as paidAt
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN departments dep ON dep.id = a.department_id
    LEFT JOIN payments p ON p.appointment_id = a.id
    WHERE a.patient_id = ?
    ORDER BY a.appointment_date DESC, a.id DESC
  `).all(req.user!.userId) as Array<Record<string, unknown>>;

  const today = getTodayDateString();
  const enriched = rows.map((row) => {
    let patientsAhead = 0;
    let queuePosition = 0;
    let estimatedWaitMinutes = 0;
    const status = String(row.status);
    if (status === 'waiting' || status === 'pending') {
      if (row.appointment_date === today) {
        const existingReminder = db
          .prepare("SELECT id FROM notifications WHERE appointment_id = ? AND type = 'reminder' LIMIT 1")
          .get(row.id);
        if (!existingReminder) {
          createNotification({
            userId: req.user!.userId,
            appointmentId: Number(row.id),
            type: 'reminder',
            title: `Today's Appointment Reminder · ${row.token_number}`,
            message: `Your OP visit with ${row.doctorName} (${row.floorWing}) is scheduled today at ${row.time_slot}.`,
            smsSentTo: String(row.patient_mobile),
          });
        }
      }
      const aheadRow = db.prepare(`
        SELECT COUNT(*) as cnt FROM appointments
        WHERE doctor_id = ? AND appointment_date = ?
          AND (status = 'consulting' OR ((status = 'waiting' OR status = 'pending') AND queue_order < ?))
      `).get(row.doctor_id, row.appointment_date, row.queue_order) as { cnt: number };
      patientsAhead = aheadRow.cnt;
      queuePosition = patientsAhead + 1;
      estimatedWaitMinutes = patientsAhead * Number(row.avgConsultMinutes || 12);
    } else if (status === 'consulting') {
      patientsAhead = 0;
      queuePosition = 1;
      estimatedWaitMinutes = 0;
    }
    return {
      ...row,
      patientsAhead,
      queuePosition,
      estimatedWaitMinutes,
    };
  });

  res.json(enriched);
});

app.post('/api/appointments/:id/cancel', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && Number(appt.patient_id) !== req.user!.userId) {
    res.status(403).json({ error: 'Not authorized to cancel this appointment.' });
    return;
  }
  if (appt.status === 'completed' || appt.status === 'cancelled') {
    res.status(400).json({ error: 'Cannot cancel an already completed or cancelled appointment.' });
    return;
  }

  db.prepare("UPDATE appointments SET status = 'cancelled', updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    id
  );
  createNotification({
    userId: Number(appt.patient_id),
    appointmentId: id,
    type: 'queue',
    title: `Appointment ${appt.token_number} Cancelled`,
    message: `Your appointment on ${appt.appointment_date} at ${appt.time_slot} has been cancelled.`,
    smsSentTo: String(appt.patient_mobile),
  });
  broadcastQueueEvent({
    type: 'queue_updated',
    doctorId: Number(appt.doctor_id),
    appointmentDate: String(appt.appointment_date),
  });
  res.json({ success: true });
});

app.post('/api/appointments/:id/remind', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const appt = db.prepare(`
    SELECT a.*, d.name as doctorName, dep.floor_wing as floorWing
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN departments dep ON dep.id = a.department_id
    WHERE a.id = ?
  `).get(id) as Record<string, unknown> | undefined;

  if (!appt || (req.user!.role !== 'admin' && Number(appt.patient_id) !== req.user!.userId)) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  createNotification({
    userId: Number(appt.patient_id),
    appointmentId: id,
    type: 'reminder',
    title: `Appointment Reminder · ${appt.token_number}`,
    message: `Reminder: Visit ${appt.doctorName} (${appt.floorWing}) on ${appt.appointment_date} at ${appt.time_slot}.`,
    smsSentTo: String(appt.patient_mobile),
  });
  res.json({ success: true });
});

// ========================
// NOTIFICATIONS
// ========================

app.get('/api/notifications', requireAuth, (req, res) => {
  const items = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT 60
  `).all(req.user!.userId);
  const unreadCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0').get(
      req.user!.userId
    ) as { cnt: number }
  ).cnt;
  res.json({ items, unreadCount });
});

app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user!.userId);
  res.json({ success: true });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.userId);
  res.json({ success: true });
});

// ========================
// DOCTOR DASHBOARD ROUTES
// ========================

app.get('/api/doctor/overview', requireAuth, requireRole('doctor'), (req, res) => {
  const doctorId = req.user!.doctorId;
  if (!doctorId) {
    res.status(404).json({ error: 'Doctor profile not linked.' });
    return;
  }
  const today = getTodayDateString();
  const doctor = db.prepare(`
    SELECT d.*, dep.name as departmentName, dep.floor_wing as floorWing
    FROM doctors d
    JOIN departments dep ON dep.id = d.department_id
    WHERE d.id = ?
  `).get(doctorId);

  const todayAppointments = db.prepare(`
    SELECT a.*, u.gender as patientGender, u.blood_group as patientBloodGroup
    FROM appointments a
    LEFT JOIN users u ON u.id = a.patient_id
    WHERE a.doctor_id = ? AND a.appointment_date = ?
    ORDER BY a.queue_order ASC, a.id ASC
  `).all(doctorId, today);

  const history = db.prepare(`
    SELECT a.*, dep.name as departmentName
    FROM appointments a
    JOIN departments dep ON dep.id = a.department_id
    WHERE a.doctor_id = ? AND (a.status = 'completed' OR a.appointment_date < ?)
    ORDER BY a.appointment_date DESC, a.id DESC
    LIMIT 50
  `).all(doctorId, today);

  res.json({ doctor, today, todayAppointments, history });
});

app.post('/api/doctor/call-next', requireAuth, requireRole('doctor'), (req, res) => {
  const doctorId = req.user!.doctorId;
  if (!doctorId) {
    res.status(404).json({ error: 'Doctor profile not linked.' });
    return;
  }
  const today = getTodayDateString();
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
  const prescription = typeof req.body?.prescription === 'string' ? req.body.prescription.trim() : '';
  const nowIso = new Date().toISOString();

  const doctor = db.prepare('SELECT name FROM doctors WHERE id = ?').get(doctorId) as { name: string };

  const txResult = db.transaction(() => {
    const current = db.prepare(`
      SELECT * FROM appointments
      WHERE doctor_id = ? AND appointment_date = ? AND status = 'consulting'
      ORDER BY queue_order ASC LIMIT 1
    `).get(doctorId, today) as Record<string, unknown> | undefined;

    if (current) {
      db.prepare(`
        UPDATE appointments
        SET status = 'completed',
            consultation_notes = COALESCE(NULLIF(?, ''), consultation_notes, 'Consultation completed.'),
            prescription_summary = COALESCE(NULLIF(?, ''), prescription_summary),
            updated_at = ?
        WHERE id = ?
      `).run(notes, prescription, nowIso, current.id);
    }

    const next = db.prepare(`
      SELECT * FROM appointments
      WHERE doctor_id = ? AND appointment_date = ? AND status IN ('waiting', 'pending')
      ORDER BY queue_order ASC, id ASC LIMIT 1
    `).get(doctorId, today) as Record<string, unknown> | undefined;

    if (next) {
      db.prepare("UPDATE appointments SET status = 'consulting', updated_at = ? WHERE id = ?").run(
        nowIso,
        next.id
      );
    }

    const upcomingAfter = db.prepare(`
      SELECT * FROM appointments
      WHERE doctor_id = ? AND appointment_date = ? AND status IN ('waiting', 'pending')
      ORDER BY queue_order ASC, id ASC LIMIT 2
    `).all(doctorId, today) as Array<Record<string, unknown>>;

    return { current, next, upcomingAfter };
  })();

  if (txResult.current) {
    createNotification({
      userId: Number(txResult.current.patient_id),
      appointmentId: Number(txResult.current.id),
      type: 'queue',
      title: `Consultation Completed · ${txResult.current.token_number}`,
      message: `Your consultation with ${doctor.name} is complete. View summary in Appointment History.`,
      smsSentTo: String(txResult.current.patient_mobile),
    });
  }

  if (txResult.next) {
    createNotification({
      userId: Number(txResult.next.patient_id),
      appointmentId: Number(txResult.next.id),
      type: 'turn',
      title: `It's Your Turn! Token ${txResult.next.token_number}`,
      message: `${doctor.name} is calling Token ${txResult.next.token_number} now. Please proceed to the consultation room.`,
      smsSentTo: String(txResult.next.patient_mobile),
    });
  }

  if (txResult.upcomingAfter[0]) {
    const up = txResult.upcomingAfter[0];
    createNotification({
      userId: Number(up.patient_id),
      appointmentId: Number(up.id),
      type: 'queue',
      title: `You Are Next · ${up.token_number}`,
      message: `Queue updated: You are next in line for ${doctor.name}. Please stay near the waiting bay.`,
      smsSentTo: String(up.patient_mobile),
    });
  }

  broadcastQueueEvent({ type: 'queue_updated', doctorId, appointmentDate: today });
  res.json({
    completedToken: txResult.current?.token_number || null,
    calledToken: txResult.next?.token_number || null,
  });
});

app.patch('/api/doctor/appointments/:id', requireAuth, requireRole('doctor'), (req, res) => {
  const id = Number(req.params.id);
  const doctorId = req.user!.doctorId;
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!appt || Number(appt.doctor_id) !== doctorId) {
    res.status(404).json({ error: 'Appointment not found for this doctor.' });
    return;
  }

  const status = typeof req.body?.status === 'string' ? req.body.status : String(appt.status);
  if (!['pending', 'waiting', 'consulting', 'completed', 'cancelled', 'skipped'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const notes = typeof req.body?.consultationNotes === 'string' ? req.body.consultationNotes.trim() : null;
  const prescription =
    typeof req.body?.prescriptionSummary === 'string' ? req.body.prescriptionSummary.trim() : null;
  const nowIso = new Date().toISOString();

  db.prepare(`
    UPDATE appointments
    SET status = ?,
        consultation_notes = COALESCE(?, consultation_notes),
        prescription_summary = COALESCE(?, prescription_summary),
        updated_at = ?
    WHERE id = ?
  `).run(status, notes, prescription, nowIso, id);

  if (status === 'consulting') {
    createNotification({
      userId: Number(appt.patient_id),
      appointmentId: id,
      type: 'turn',
      title: `Your Turn Now · ${appt.token_number}`,
      message: `Doctor has called Token ${appt.token_number}. Please enter the consultation room.`,
      smsSentTo: String(appt.patient_mobile),
    });
  } else if (status !== appt.status) {
    createNotification({
      userId: Number(appt.patient_id),
      appointmentId: id,
      type: 'queue',
      title: `Token ${appt.token_number} Updated`,
      message: `Your appointment status changed to ${status}.`,
      smsSentTo: String(appt.patient_mobile),
    });
  }

  broadcastQueueEvent({
    type: 'queue_updated',
    doctorId: Number(appt.doctor_id),
    appointmentDate: String(appt.appointment_date),
  });
  res.json({ success: true });
});

app.patch('/api/doctor/availability', requireAuth, requireRole('doctor'), (req, res) => {
  const isAvailable = req.body?.isAvailable ? 1 : 0;
  db.prepare('UPDATE doctors SET is_available = ? WHERE id = ?').run(isAvailable, req.user!.doctorId);
  broadcastQueueEvent({ type: 'catalog_updated', doctorId: req.user!.doctorId || undefined });
  res.json({ success: true, isAvailable: Boolean(isAvailable) });
});

// ========================
// ADMIN DASHBOARD & ANALYTICS
// ========================

app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const today = getTodayDateString();
  const departments = db.prepare('SELECT * FROM departments ORDER BY id ASC').all();
  const doctors = db.prepare(`
    SELECT d.*, dep.name as departmentName, u.email, u.mobile
    FROM doctors d
    JOIN departments dep ON dep.id = d.department_id
    LEFT JOIN users u ON u.id = d.user_id
    ORDER BY d.id ASC
  `).all();

  const patients = db.prepare(`
    SELECT u.id, u.name, u.email, u.mobile, u.age, u.gender, u.blood_group, u.address, u.preferred_language, u.created_at,
      (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = u.id) as appointmentCount
    FROM users u
    WHERE u.role = 'patient'
    ORDER BY u.id DESC
  `).all();

  const appointments = db.prepare(`
    SELECT a.*, d.name as doctorName, dep.name as departmentName, p.amount as paidAmount, p.receipt_number as receiptNumber
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN departments dep ON dep.id = a.department_id
    LEFT JOIN payments p ON p.appointment_id = a.id
    ORDER BY a.appointment_date DESC, a.queue_order ASC, a.id DESC
    LIMIT 150
  `).all();

  // Analytics & Reports
  const totals = db.prepare(`
    SELECT
      COUNT(*) as totalAppointments,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completedAppointments,
      SUM(CASE WHEN status IN ('pending', 'waiting', 'consulting') THEN 1 ELSE 0 END) as pendingAppointments,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelledAppointments,
      SUM(CASE WHEN appointment_date = ? THEN 1 ELSE 0 END) as todayAppointments
    FROM appointments
  `).get(today) as Record<string, number>;

  const revenueRow = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as totalRevenue FROM payments WHERE status = 'success'
  `).get() as { totalRevenue: number };

  // Daily report (last 7 days including today)
  const dailyReport: Array<{
    date: string;
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    revenue: number;
  }> = [];

  for (let offset = -6; offset <= 0; offset++) {
    const dStr = getOffsetDateString(offset);
    const dayRow = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status IN ('pending', 'waiting', 'consulting') THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
      FROM appointments WHERE appointment_date = ?
    `).get(dStr) as { total: number; completed: number; pending: number; cancelled: number };

    const dayRev = db.prepare(`
      SELECT COALESCE(SUM(p.amount), 0) as revenue
      FROM payments p
      JOIN appointments a ON a.id = p.appointment_id
      WHERE a.appointment_date = ? AND p.status = 'success'
    `).get(dStr) as { revenue: number };

    dailyReport.push({
      date: dStr,
      total: dayRow.total || 0,
      completed: dayRow.completed || 0,
      pending: dayRow.pending || 0,
      cancelled: dayRow.cancelled || 0,
      revenue: dayRev.revenue || 0,
    });
  }

  const departmentReport = db.prepare(`
    SELECT dep.id, dep.name, dep.code,
      COUNT(a.id) as total,
      SUM(CASE WHEN a.status = 'completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN a.status IN ('pending', 'waiting', 'consulting') THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN a.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
      COALESCE(SUM(CASE WHEN p.status = 'success' THEN p.amount ELSE 0 END), 0) as revenue
    FROM departments dep
    LEFT JOIN appointments a ON a.department_id = dep.id
    LEFT JOIN payments p ON p.appointment_id = a.id
    GROUP BY dep.id
    ORDER BY total DESC, dep.id ASC
  `).all();

  res.json({
    today,
    departments,
    doctors,
    patients,
    appointments,
    analytics: {
      totalAppointments: totals.totalAppointments || 0,
      completedAppointments: totals.completedAppointments || 0,
      pendingAppointments: totals.pendingAppointments || 0,
      cancelledAppointments: totals.cancelledAppointments || 0,
      todayAppointments: totals.todayAppointments || 0,
      totalRevenue: revenueRow.totalRevenue || 0,
      dailyReport,
      departmentReport,
    },
  });
});

app.post('/api/admin/doctors', requireAuth, requireRole('admin'), (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const departmentId = Number(req.body?.departmentId);
  const qualification = typeof req.body?.qualification === 'string' ? req.body.qualification.trim() : '';
  const specialization = typeof req.body?.specialization === 'string' ? req.body.specialization.trim() : '';
  const experienceYears = Number(req.body?.experienceYears || 5);
  const consultationFee = Number(req.body?.consultationFee || 500);
  const timings = typeof req.body?.timings === 'string' ? req.body.timings.trim() : 'Mon – Sat · 09:00 AM – 05:00 PM';
  const hospitalName =
    typeof req.body?.hospitalName === 'string' && req.body.hospitalName.trim()
      ? req.body.hospitalName.trim()
      : 'PranaCare Multi-Specialty Hospital';
  const hospitalAddress =
    typeof req.body?.hospitalAddress === 'string' && req.body.hospitalAddress.trim()
      ? req.body.hospitalAddress.trim()
      : 'Jubilee Hills Medical Corridor';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const slotsInput = Array.isArray(req.body?.slots)
    ? req.body.slots.map(String)
    : ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '03:00 PM', '03:30 PM', '04:00 PM'];

  if (name.length < 2 || !Number.isInteger(departmentId) || !qualification || !specialization) {
    res.status(400).json({ error: 'Name, department, qualification, and specialization are required.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const tx = db.transaction(() => {
    let userId: number | null = null;
    if (email || mobile) {
      const dup = db
        .prepare('SELECT id FROM users WHERE (email IS NOT NULL AND email = ?) OR (mobile IS NOT NULL AND mobile = ?)')
        .get(email || null, mobile || null);
      if (dup) throw new Error('DUPLICATE_CONTACT');
      const uRes = db.prepare(`
        INSERT INTO users (role, name, email, mobile, password_hash, preferred_language, created_at)
        VALUES ('doctor', ?, ?, ?, ?, 'en', ?)
      `).run(name, email || null, mobile || null, password.length >= 6 ? hashPassword(password) : null, nowIso);
      userId = Number(uRes.lastInsertRowid);
    }

    const dRes = db.prepare(`
      INSERT INTO doctors (
        user_id, department_id, name, photo_url, qualification, specialization,
        experience_years, rating, reviews_count, hospital_name, hospital_address,
        consultation_fee, timings, slots_json, avg_consult_minutes, is_available
      ) VALUES (?, ?, ?, '', ?, ?, ?, 4.8, 12, ?, ?, ?, ?, ?, 12, 1)
    `).run(
      userId,
      departmentId,
      name,
      qualification,
      specialization,
      Math.max(1, Math.round(experienceYears)),
      hospitalName,
      hospitalAddress,
      Math.max(100, Math.round(consultationFee)),
      timings,
      JSON.stringify(slotsInput)
    );
    return Number(dRes.lastInsertRowid);
  });

  try {
    const newId = tx();
    broadcastQueueEvent({ type: 'catalog_updated', doctorId: newId });
    res.status(201).json({ id: newId });
  } catch (err) {
    if (err instanceof Error && err.message === 'DUPLICATE_CONTACT') {
      res.status(409).json({ error: 'Email or mobile number already belongs to another user.' });
      return;
    }
    res.status(500).json({ error: 'Failed to create doctor.' });
  }
});

app.put('/api/admin/doctors/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM doctors WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Doctor not found.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : String(existing.name);
  const departmentId = Number(req.body?.departmentId || existing.department_id);
  const qualification =
    typeof req.body?.qualification === 'string' ? req.body.qualification.trim() : String(existing.qualification);
  const specialization =
    typeof req.body?.specialization === 'string' ? req.body.specialization.trim() : String(existing.specialization);
  const experienceYears = Number(req.body?.experienceYears ?? existing.experience_years);
  const consultationFee = Number(req.body?.consultationFee ?? existing.consultation_fee);
  const timings = typeof req.body?.timings === 'string' ? req.body.timings.trim() : String(existing.timings);
  const isAvailable = req.body?.isAvailable !== undefined ? (req.body.isAvailable ? 1 : 0) : Number(existing.is_available);
  const slotsJson = Array.isArray(req.body?.slots) ? JSON.stringify(req.body.slots) : String(existing.slots_json);

  db.prepare(`
    UPDATE doctors
    SET name = ?, department_id = ?, qualification = ?, specialization = ?,
        experience_years = ?, consultation_fee = ?, timings = ?, is_available = ?, slots_json = ?
    WHERE id = ?
  `).run(name, departmentId, qualification, specialization, experienceYears, consultationFee, timings, isAvailable, slotsJson, id);

  if (existing.user_id) {
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, existing.user_id);
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length >= 6) {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
        hashPassword(req.body.newPassword),
        existing.user_id
      );
    }
  }

  broadcastQueueEvent({ type: 'catalog_updated', doctorId: id });
  res.json({ success: true });
});

app.delete('/api/admin/doctors/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const doc = db.prepare('SELECT user_id FROM doctors WHERE id = ?').get(id) as { user_id: number | null } | undefined;
  if (!doc) {
    res.status(404).json({ error: 'Doctor not found.' });
    return;
  }
  db.transaction(() => {
    db.prepare('DELETE FROM doctors WHERE id = ?').run(id);
    if (doc.user_id) {
      db.prepare('DELETE FROM users WHERE id = ?').run(doc.user_id);
    }
  })();
  broadcastQueueEvent({ type: 'catalog_updated' });
  res.json({ success: true });
});

app.post('/api/admin/departments', requireAuth, requireRole('admin'), (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().slice(0, 4) : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const floorWing = typeof req.body?.floorWing === 'string' ? req.body.floorWing.trim() : 'Block A';
  if (!name || !code || !description) {
    res.status(400).json({ error: 'Department name, short code, and description are required.' });
    return;
  }
  try {
    const r = db
      .prepare('INSERT INTO departments (name, code, description, floor_wing, is_active) VALUES (?, ?, ?, ?, 1)')
      .run(name, code, description, floorWing);
    broadcastQueueEvent({ type: 'catalog_updated' });
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: 'Department name already exists.' });
  }
});

app.put('/api/admin/departments/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM departments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : String(existing.name);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().slice(0, 4) : String(existing.code);
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : String(existing.description);
  const floorWing =
    typeof req.body?.floorWing === 'string' ? req.body.floorWing.trim() : String(existing.floor_wing);
  const isActive = req.body?.isActive !== undefined ? (req.body.isActive ? 1 : 0) : Number(existing.is_active);

  db.prepare('UPDATE departments SET name = ?, code = ?, description = ?, floor_wing = ?, is_active = ? WHERE id = ?').run(
    name,
    code,
    description,
    floorWing,
    isActive,
    id
  );
  broadcastQueueEvent({ type: 'catalog_updated' });
  res.json({ success: true });
});

app.put('/api/admin/patients/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'patient'").get(id) as UserRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
  const age = req.body?.age !== undefined ? Number(req.body.age) : existing.age;
  const gender = typeof req.body?.gender === 'string' ? req.body.gender.trim() : existing.gender;
  const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : existing.mobile;
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : existing.email;
  const bloodGroup = typeof req.body?.bloodGroup === 'string' ? req.body.bloodGroup.trim() : existing.blood_group;
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : existing.address;

  db.prepare(`
    UPDATE users SET name = ?, age = ?, gender = ?, mobile = ?, email = ?, blood_group = ?, address = ?
    WHERE id = ?
  `).run(name, age, gender, mobile, email, bloodGroup, address, id);

  res.json({ success: true });
});

app.patch('/api/admin/appointments/:id', requireAuth, requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  const status = typeof req.body?.status === 'string' ? req.body.status : String(appt.status);
  if (!['pending', 'waiting', 'consulting', 'completed', 'cancelled', 'skipped'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    new Date().toISOString(),
    id
  );
  createNotification({
    userId: Number(appt.patient_id),
    appointmentId: id,
    type: 'queue',
    title: `Token ${appt.token_number} · ${status}`,
    message: `Hospital admin updated your appointment status to ${status}.`,
    smsSentTo: String(appt.patient_mobile),
  });
  broadcastQueueEvent({
    type: 'queue_updated',
    doctorId: Number(appt.doctor_id),
    appointmentDate: String(appt.appointment_date),
  });
  res.json({ success: true });
});

// ========================
// VITE / STATIC SERVING
// ========================

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PranaOP Smart Queue Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
