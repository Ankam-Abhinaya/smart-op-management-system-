export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn';
export type UserRole = 'patient' | 'doctor' | 'admin';

export interface User {
  id: number;
  patientHealthId?: string | null;
  role: UserRole;
  name: string;
  email: string | null;
  mobile: string | null;
  age: number | null;
  gender: string | null;
  bloodGroup: string | null;
  address: string | null;
  preferredLanguage: LanguageCode;
  doctorId: number | null;
  createdAt: string;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description: string;
  floor_wing: string;
  is_active: number;
  doctorCount?: number;
  waitingToday?: number;
}

export interface Doctor {
  id: number;
  userId: number | null;
  departmentId: number;
  departmentName: string;
  departmentCode: string;
  floorWing: string;
  name: string;
  photoUrl: string;
  qualification: string;
  specialization: string;
  experienceYears: number;
  rating: number;
  reviewsCount: number;
  hospitalName: string;
  hospitalAddress: string;
  consultationFee: number;
  timings: string;
  slots: string[];
  bookedSlots: string[];
  waitingCount: number;
  avgConsultMinutes: number;
  isAvailable: boolean;
  email?: string | null;
  mobile?: string | null;
}

export type AppointmentStatus =
  | 'pending'
  | 'waiting'
  | 'consulting'
  | 'completed'
  | 'cancelled'
  | 'skipped';

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  department_id: number;
  patient_name: string;
  patient_age: number;
  patient_mobile: string;
  symptoms: string | null;
  appointment_date: string;
  time_slot: string;
  token_number: string;
  queue_order: number;
  status: AppointmentStatus;
  consultation_notes: string | null;
  prescription_summary: string | null;
  payment_status: string;
  created_at: string;
  updated_at: string;
  doctorName?: string;
  doctorQualification?: string;
  doctorSpecialization?: string;
  doctorPhoto?: string;
  consultationFee?: number;
  avgConsultMinutes?: number;
  hospitalName?: string;
  departmentName?: string;
  floorWing?: string;
  receiptNumber?: string;
  transactionId?: string;
  paidAmount?: number;
  paymentMethod?: string;
  paymentDetail?: string;
  paidAt?: string;
  patientsAhead?: number;
  queuePosition?: number;
  estimatedWaitMinutes?: number;
  patientGender?: string;
  patientBloodGroup?: string;
}

export interface QueueEntry {
  id: number;
  tokenNumber: string;
  timeSlot: string;
  queueOrder: number;
  status: AppointmentStatus;
  patientDisplay: string;
  isMine: boolean;
}

export interface LiveQueueResponse {
  date: string;
  doctor: {
    id: number;
    name: string;
    departmentName: string;
    floorWing: string;
    avgConsultMinutes: number;
    isAvailable: boolean;
  };
  currentlyConsulting: QueueEntry | null;
  nextToken: QueueEntry | null;
  waitingList: QueueEntry[];
  completedList: QueueEntry[];
  skippedList: QueueEntry[];
  myStatus: {
    tokenNumber: string;
    status: AppointmentStatus;
    position: number | null;
    patientsAhead: number;
    estimatedWaitMinutes: number;
  } | null;
  counts: {
    total: number;
    waiting: number;
    completed: number;
    consulting: number;
    skipped: number;
  };
}

export interface NotificationItem {
  id: number;
  user_id: number;
  appointment_id: number | null;
  type: string;
  title: string;
  message: string;
  sms_sent_to: string | null;
  is_read: number;
  created_at: string;
}

export interface AdminOverview {
  today: string;
  departments: Department[];
  doctors: Array<{
    id: number;
    user_id: number | null;
    department_id: number;
    departmentName: string;
    name: string;
    photo_url: string;
    qualification: string;
    specialization: string;
    experience_years: number;
    rating: number;
    consultation_fee: number;
    timings: string;
    slots_json: string;
    is_available: number;
    email: string | null;
    mobile: string | null;
  }>;
  patients: Array<{
    id: number;
    name: string;
    email: string | null;
    mobile: string | null;
    age: number | null;
    gender: string | null;
    blood_group: string | null;
    address: string | null;
    preferred_language: string;
    created_at: string;
    appointmentCount: number;
  }>;
  appointments: Appointment[];
  analytics: {
    totalAppointments: number;
    completedAppointments: number;
    pendingAppointments: number;
    cancelledAppointments: number;
    todayAppointments: number;
    totalRevenue: number;
    dailyReport: Array<{
      date: string;
      total: number;
      completed: number;
      pending: number;
      cancelled: number;
      revenue: number;
    }>;
    departmentReport: Array<{
      id: number;
      name: string;
      code: string;
      total: number;
      completed: number;
      pending: number;
      cancelled: number;
      revenue: number;
    }>;
  };
}
