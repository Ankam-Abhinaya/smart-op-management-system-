import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'smart_op.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateString(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'admin')),
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      mobile TEXT UNIQUE,
      password_hash TEXT,
      age INTEGER,
      gender TEXT,
      blood_group TEXT,
      address TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL,
      description TEXT NOT NULL,
      floor_wing TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
      name TEXT NOT NULL,
      photo_url TEXT,
      qualification TEXT NOT NULL,
      specialization TEXT NOT NULL,
      experience_years INTEGER NOT NULL DEFAULT 5,
      rating REAL NOT NULL DEFAULT 4.8,
      reviews_count INTEGER NOT NULL DEFAULT 120,
      hospital_name TEXT NOT NULL,
      hospital_address TEXT NOT NULL,
      consultation_fee INTEGER NOT NULL DEFAULT 500,
      timings TEXT NOT NULL,
      slots_json TEXT NOT NULL,
      avg_consult_minutes INTEGER NOT NULL DEFAULT 12,
      is_available INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
      patient_name TEXT NOT NULL,
      patient_age INTEGER NOT NULL,
      patient_mobile TEXT NOT NULL,
      symptoms TEXT,
      appointment_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      token_number TEXT NOT NULL UNIQUE,
      queue_order INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('pending', 'waiting', 'consulting', 'completed', 'cancelled', 'skipped')),
      consultation_notes TEXT,
      prescription_summary TEXT,
      payment_status TEXT NOT NULL DEFAULT 'paid' CHECK(payment_status IN ('paid', 'pending', 'refunded')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL CHECK(method IN ('UPI', 'Card', 'NetBanking')),
      method_detail TEXT NOT NULL,
      transaction_id TEXT NOT NULL UNIQUE,
      receipt_number TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'success',
      paid_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      sms_sent_to TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_doc_date ON appointments(doctor_id, appointment_date, status);
    CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id, appointment_date);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const deptCount = (db.prepare('SELECT COUNT(*) as cnt FROM departments').get() as { cnt: number }).cnt;
  if (deptCount === 0) {
    const insertDept = db.prepare(`
      INSERT INTO departments (name, code, description, floor_wing, is_active)
      VALUES (?, ?, ?, ?, 1)
    `);
    const departments = [
      ['General Medicine', 'GM', 'Primary outpatient consultations, fever, chronic care & preventive health screenings.', 'Block A · Ground Floor'],
      ['Cardiology', 'CAR', 'Heart health, ECG evaluation, hypertension, arrhythmia & interventional follow-ups.', 'Block B · 2nd Floor'],
      ['Dermatology', 'DER', 'Clinical skin, hair & nail care, allergy testing, and dermatologic procedures.', 'Block A · 1st Floor'],
      ['Orthopedics', 'ORT', 'Bone, joint, spine consultations, fracture care, and sports injury rehabilitation.', 'Block C · 1st Floor'],
      ['Gynecology', 'GYN', 'Women’s health, prenatal care, hormonal wellness, and maternal outpatient clinics.', 'Block B · 3rd Floor'],
      ['Pediatrics', 'PED', 'Infant, child & adolescent wellness, immunizations, and pediatric acute care.', 'Block A · 2nd Floor'],
    ];
    for (const d of departments) {
      insertDept.run(...d);
    }
  }

  const docCount = (db.prepare('SELECT COUNT(*) as cnt FROM doctors').get() as { cnt: number }).cnt;
  if (docCount === 0) {
    const getDeptId = (name: string) =>
      (db.prepare('SELECT id FROM departments WHERE name = ?').get(name) as { id: number }).id;

    const nowIso = new Date().toISOString();
    const insertUser = db.prepare(`
      INSERT INTO users (role, name, email, mobile, password_hash, preferred_language, created_at)
      VALUES ('doctor', ?, ?, ?, NULL, 'en', ?)
    `);
    const insertDoctor = db.prepare(`
      INSERT INTO doctors (
        user_id, department_id, name, photo_url, qualification, specialization,
        experience_years, rating, reviews_count, hospital_name, hospital_address,
        consultation_fee, timings, slots_json, avg_consult_minutes, is_available
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const defaultMorningSlots = JSON.stringify([
      '09:00 AM', '09:20 AM', '09:40 AM', '10:00 AM', '10:20 AM', '10:40 AM',
      '11:00 AM', '11:20 AM', '11:40 AM', '12:00 PM', '02:30 PM', '03:00 PM',
      '03:30 PM', '04:00 PM', '04:30 PM', '05:00 PM'
    ]);

    const seededDoctors = [
      {
        dept: 'General Medicine',
        name: 'Dr. Priya Sharma',
        email: 'priya.sharma@pranaop.org',
        mobile: '9848011001',
        photo: '/src/assets/images/doctor_general_med_1796046523131.jpg',
        qual: 'MBBS, MD (Internal Medicine)',
        spec: 'Internal Medicine & Diabetology',
        exp: 11,
        rating: 4.9,
        reviews: 342,
        fee: 500,
        timings: 'Mon – Sat · 09:00 AM – 05:30 PM',
        avgMin: 10,
      },
      {
        dept: 'Cardiology',
        name: 'Dr. Rahul Sharma',
        email: 'rahul.sharma@pranaop.org',
        mobile: '9848011002',
        photo: '/src/assets/images/doctor_cardiology_1796046522721.jpg',
        qual: 'MBBS, MD, DM (Cardiology)',
        spec: 'Interventional & Preventive Cardiology',
        exp: 16,
        rating: 4.9,
        reviews: 418,
        fee: 900,
        timings: 'Mon – Sat · 09:00 AM – 04:30 PM',
        avgMin: 15,
      },
      {
        dept: 'Dermatology',
        name: 'Dr. Meera Iyer',
        email: 'meera.iyer@pranaop.org',
        mobile: '9848011003',
        photo: '/src/assets/images/doctor_dermatology_1796046523569.jpg',
        qual: 'MBBS, MD (Dermatology, Venereology)',
        spec: 'Clinical Dermatology & Allergology',
        exp: 9,
        rating: 4.8,
        reviews: 215,
        fee: 650,
        timings: 'Mon – Fri · 09:30 AM – 05:00 PM',
        avgMin: 12,
      },
      {
        dept: 'Orthopedics',
        name: 'Dr. Rajesh Kulkarni',
        email: 'rajesh.kulkarni@pranaop.org',
        mobile: '9848011004',
        photo: '/src/assets/images/doctor_orthopedics_1796046523241.jpg',
        qual: 'MBBS, MS (Orthopedics)',
        spec: 'Joint Replacement & Sports Injury',
        exp: 14,
        rating: 4.8,
        reviews: 289,
        fee: 750,
        timings: 'Mon – Sat · 09:00 AM – 05:00 PM',
        avgMin: 14,
      },
      {
        dept: 'Pediatrics',
        name: 'Dr. Kavitha Nair',
        email: 'kavitha.nair@pranaop.org',
        mobile: '9848011005',
        photo: '/src/assets/images/doctor_pediatrics_1796046523177.jpg',
        qual: 'MBBS, MD (Pediatrics)',
        spec: 'Neonatology & Child Immunization',
        exp: 12,
        rating: 4.9,
        reviews: 376,
        fee: 600,
        timings: 'Mon – Sat · 09:00 AM – 05:30 PM',
        avgMin: 12,
      },
      {
        dept: 'Gynecology',
        name: 'Dr. Ananya Deshmukh',
        email: 'ananya.deshmukh@pranaop.org',
        mobile: '9848011006',
        photo: '',
        qual: 'MBBS, MS (Obstetrics & Gynecology)',
        spec: 'Maternal Care & Reproductive Health',
        exp: 13,
        rating: 4.9,
        reviews: 304,
        fee: 700,
        timings: 'Mon – Sat · 09:30 AM – 05:00 PM',
        avgMin: 15,
      },
    ];

    for (const doc of seededDoctors) {
      const userRes = insertUser.run(doc.name, doc.email, doc.mobile, nowIso);
      const userId = Number(userRes.lastInsertRowid);
      const deptId = getDeptId(doc.dept);
      insertDoctor.run(
        userId,
        deptId,
        doc.name,
        doc.photo,
        doc.qual,
        doc.spec,
        doc.exp,
        doc.rating,
        doc.reviews,
        'PranaCare Multi-Specialty Hospital',
        'Jubilee Hills Medical Corridor, Wing A–C',
        doc.fee,
        doc.timings,
        defaultMorningSlots,
        doc.avgMin
      );
    }
  }

  // Seed realistic initial queue & historical appointments for reports/live queue demo if empty
  const apptCount = (db.prepare('SELECT COUNT(*) as cnt FROM appointments').get() as { cnt: number }).cnt;
  if (apptCount === 0) {
    const nowIso = new Date().toISOString();
    const today = getTodayDateString();
    const insertPatient = db.prepare(`
      INSERT INTO users (role, name, email, mobile, password_hash, age, gender, blood_group, address, preferred_language, created_at)
      VALUES ('patient', ?, ?, ?, NULL, ?, ?, ?, ?, 'en', ?)
    `);

    const samplePatients = [
      ['Srinivas Rao', 'srinivas.rao@example.org', '9000100001', 42, 'Male', 'O+', 'Banjara Hills', nowIso],
      ['Lakshmi Devi', 'lakshmi.devi@example.org', '9000100002', 35, 'Female', 'B+', 'Madhapur', nowIso],
      ['Karthik Varma', 'karthik.varma@example.org', '9000100003', 28, 'Male', 'A+', 'Gachibowli', nowIso],
      ['Deepika Menon', 'deepika.menon@example.org', '9000100004', 31, 'Female', 'AB+', 'Kondapur', nowIso],
      ['Arjun Reddy', 'arjun.reddy@example.org', '9000100005', 54, 'Male', 'O-', 'Jubilee Hills', nowIso],
    ];

    const patientIds: number[] = [];
    for (const p of samplePatients) {
      const r = insertPatient.run(...p);
      patientIds.push(Number(r.lastInsertRowid));
    }

    const docs = db.prepare(`
      SELECT d.id, d.department_id, d.consultation_fee, dep.code
      FROM doctors d JOIN departments dep ON dep.id = d.department_id
      ORDER BY d.id ASC
    `).all() as Array<{ id: number; department_id: number; consultation_fee: number; code: string }>;

    const insertAppt = db.prepare(`
      INSERT INTO appointments (
        patient_id, doctor_id, department_id, patient_name, patient_age, patient_mobile,
        symptoms, appointment_date, time_slot, token_number, queue_order, status,
        consultation_notes, prescription_summary, payment_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)
    `);

    const insertPayment = db.prepare(`
      INSERT INTO payments (
        appointment_id, patient_id, amount, method, method_detail, transaction_id, receipt_number, status, paid_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'success', ?)
    `);

    const slots = ['09:00 AM', '09:20 AM', '09:40 AM', '10:00 AM', '10:20 AM'];
    let seq = 1;

    // Seed past 4 days completed appointments for rich analytics
    for (let dayOffset = -4; dayOffset <= -1; dayOffset++) {
      const dateStr = getOffsetDateString(dayOffset);
      for (let i = 0; i < docs.length; i++) {
        const doc = docs[i];
        const pIdx = (i + Math.abs(dayOffset)) % patientIds.length;
        const pInfo = samplePatients[pIdx];
        const token = `OP-${doc.code}-${String(seq).padStart(3, '0')}`;
        const status = i === 4 && dayOffset === -2 ? 'cancelled' : 'completed';
        const res = insertAppt.run(
          patientIds[pIdx],
          doc.id,
          doc.department_id,
          pInfo[0],
          pInfo[3],
          pInfo[2],
          'Routine outpatient follow-up & vitals check',
          dateStr,
          slots[i % slots.length],
          token,
          i + 1,
          status,
          status === 'completed' ? 'Vitals stable. Advised routine hydration and follow-up in 2 weeks.' : null,
          status === 'completed' ? 'Tab Paracetamol 500mg SOS, Multivitamin OD x 10 days' : null,
          nowIso,
          nowIso
        );
        const apptId = Number(res.lastInsertRowid);
        insertPayment.run(
          apptId,
          patientIds[pIdx],
          doc.consultation_fee + 20,
          i % 3 === 0 ? 'UPI' : i % 3 === 1 ? 'Card' : 'NetBanking',
          i % 3 === 0 ? 'patient@upi' : i % 3 === 1 ? '**** 4821' : 'HDFC NetBanking',
          `TXN-${dateStr.replace(/-/g, '')}-${String(seq).padStart(4, '0')}`,
          `REC-${dateStr.replace(/-/g, '')}-${String(seq).padStart(4, '0')}`,
          nowIso
        );
        seq++;
      }
    }

    // Seed today's active queue across doctors so Live Queue & Doctor Dashboard are immediately populated
    const todayQueueSpecs: Array<{ docIdx: number; slotIdx: number; pIdx: number; status: string; symptoms: string }> = [
      { docIdx: 0, slotIdx: 0, pIdx: 0, status: 'completed', symptoms: 'Seasonal fever and mild sore throat' },
      { docIdx: 0, slotIdx: 1, pIdx: 1, status: 'consulting', symptoms: 'Blood pressure routine checkup' },
      { docIdx: 0, slotIdx: 2, pIdx: 2, status: 'waiting', symptoms: 'Persistent fatigue for 4 days' },
      { docIdx: 0, slotIdx: 3, pIdx: 3, status: 'waiting', symptoms: 'Annual health screening review' },
      { docIdx: 1, slotIdx: 0, pIdx: 4, status: 'consulting', symptoms: 'Chest discomfort & ECG follow-up' },
      { docIdx: 1, slotIdx: 1, pIdx: 0, status: 'waiting', symptoms: 'Hypertension medication review' },
      { docIdx: 2, slotIdx: 0, pIdx: 3, status: 'waiting', symptoms: 'Skin rash & allergy evaluation' },
      { docIdx: 3, slotIdx: 0, pIdx: 2, status: 'consulting', symptoms: 'Right knee pain after running' },
      { docIdx: 4, slotIdx: 0, pIdx: 1, status: 'waiting', symptoms: 'Pediatric immunization schedule' },
    ];

    const queueOrderByDoc = new Map<number, number>();
    for (const item of todayQueueSpecs) {
      const doc = docs[item.docIdx];
      if (!doc) continue;
      const pInfo = samplePatients[item.pIdx];
      const nextOrder = (queueOrderByDoc.get(doc.id) || 0) + 1;
      queueOrderByDoc.set(doc.id, nextOrder);
      const token = `OP-${doc.code}-${String(seq).padStart(3, '0')}`;
      const res = insertAppt.run(
        patientIds[item.pIdx],
        doc.id,
        doc.department_id,
        pInfo[0],
        pInfo[3],
        pInfo[2],
        item.symptoms,
        today,
        slots[item.slotIdx],
        token,
        nextOrder,
        item.status,
        item.status === 'completed' ? 'Vitals normal, prescribed symptomatic relief.' : null,
        item.status === 'completed' ? 'Warm saline gargle, Vitamin C 500mg OD' : null,
        nowIso,
        nowIso
      );
      const apptId = Number(res.lastInsertRowid);
      insertPayment.run(
        apptId,
        patientIds[item.pIdx],
        doc.consultation_fee + 20,
        'UPI',
        'prana@upi',
        `TXN-${today.replace(/-/g, '')}-${String(seq).padStart(4, '0')}`,
        `REC-${today.replace(/-/g, '')}-${String(seq).padStart(4, '0')}`,
        nowIso
      );
      seq++;
    }
  }
}
