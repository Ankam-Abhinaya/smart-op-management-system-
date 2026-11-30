import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Clock,
  Globe,
  History,
  Home,
  LogOut,
  Stethoscope,
  Ticket,
} from 'lucide-react';
import { apiFetch, getTodayIso } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AppointmentHistoryView } from './components/AppointmentHistoryView';
import { AuthView } from './components/AuthView';
import { BookingPaymentModal } from './components/BookingPaymentModal';
import { BrandEmblem } from './components/BrandAndAvatar';
import { DoctorDashboard } from './components/DoctorDashboard';
import { DoctorsCatalog } from './components/DoctorsCatalog';
import { LiveQueueView } from './components/LiveQueueView';
import { MyTokenView } from './components/MyTokenView';
import { NotificationsView } from './components/NotificationsView';
import { PatientHome } from './components/PatientHome';
import { SplashScreen } from './components/SplashScreen';
import { LANGUAGES, t } from './i18n';
import type {
  Appointment,
  Department,
  Doctor,
  LanguageCode,
  NotificationItem,
  User,
} from './types';

type ScreenMode = 'splash' | 'auth' | 'public_queue' | 'portal';
type PatientTab = 'home' | 'doctors' | 'token' | 'queue' | 'history' | 'notifications';

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('splash');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  // Shared real-time catalog & patient data
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso());
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<number | null>(null);

  // Patient state
  const [patientTab, setPatientTab] = useState<PatientTab>('home');
  const [myAppointments, setMyAppointments] = useState<Appointment[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  // Doctor & Admin live queue switch
  const [staffViewQueue, setStaffViewQueue] = useState(false);

  // Live queue target selection
  const [queueDoctorId, setQueueDoctorId] = useState<number | null>(null);
  const [queueDate, setQueueDate] = useState<string>(getTodayIso());

  // Booking Modal state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [bookingSlot, setBookingSlot] = useState<string | undefined>(undefined);

  // Real-time SSE tick
  const [liveRefreshTick, setLiveRefreshTick] = useState(0);

  const loadCatalog = useCallback(async () => {
    try {
      const [depts, docs] = await Promise.all([
        apiFetch<Department[]>('/api/departments'),
        apiFetch<Doctor[]>(`/api/doctors?date=${encodeURIComponent(selectedDate)}`),
      ]);
      setDepartments(depts);
      setDoctors(docs);
    } catch {
      // ignore transient
    }
  }, [selectedDate]);

  const loadPatientData = useCallback(async () => {
    if (!token) return;
    try {
      const [appts, notifRes] = await Promise.all([
        apiFetch<Appointment[]>('/api/appointments/my', {}, token),
        apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications', {}, token),
      ]);
      setMyAppointments(appts);
      setNotifications(notifRes.items);
      setUnreadNotifications(notifRes.unreadCount);
    } catch {
      // ignore transient
    }
  }, [token]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog, liveRefreshTick]);

  useEffect(() => {
    if (token && user?.role === 'patient') {
      void loadPatientData();
    }
  }, [token, user?.role, loadPatientData, liveRefreshTick]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (
          parsed?.type === 'queue_updated' ||
          parsed?.type === 'notification_created' ||
          parsed?.type === 'catalog_updated'
        ) {
          setLiveRefreshTick((prev) => prev + 1);
        }
      } catch {
        // ignore heartbeat parse
      }
    };
    return () => {
      es.close();
    };
  }, []);

  const handleLanguageChange = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (token) {
      try {
        await apiFetch(
          '/api/auth/language',
          {
            method: 'PATCH',
            body: JSON.stringify({ language: nextLang }),
          },
          token
        );
      } catch {
        // ignore
      }
    }
  };

  const handleAuthSuccess = (newToken: string, loggedUser: User) => {
    setToken(newToken);
    setUser(loggedUser);
    if (loggedUser.preferredLanguage && ['en', 'te', 'hi', 'ta', 'kn'].includes(loggedUser.preferredLanguage)) {
      setLanguage(loggedUser.preferredLanguage);
    }
    setPatientTab('home');
    setStaffViewQueue(false);
    setScreen('portal');
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setMyAppointments([]);
    setNotifications([]);
    setUnreadNotifications(0);
    setStaffViewQueue(false);
    setScreen('auth');
  };

  const openBooking = (doctor: Doctor | null, slot?: string) => {
    setBookingDoctor(doctor);
    setBookingSlot(slot);
    setBookingOpen(true);
  };

  // 1. SPLASH SCREEN
  if (screen === 'splash') {
    return (
      <SplashScreen
        language={language}
        onSelectLanguage={(l) => void handleLanguageChange(l)}
        onEnterPortal={() => setScreen('auth')}
        onViewLiveQueue={() => setScreen('public_queue')}
      />
    );
  }

  // 2. PUBLIC LIVE QUEUE BOARD (accessible straight from Splash Screen)
  if (screen === 'public_queue') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-6">
            <button
              type="button"
              onClick={() => setScreen('splash')}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <BrandEmblem size={30} />
              <span className="font-display font-bold text-slate-900">{t(language, 'appName')}</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('auth')}
              className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              {t(language, 'signIn')} / {t(language, 'bookNow')}
            </button>
          </div>
        </header>
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
          <LiveQueueView
            language={language}
            token={null}
            doctors={doctors}
            liveRefreshTick={liveRefreshTick}
          />
        </main>
      </div>
    );
  }

  // 3. AUTHENTICATION SCREEN
  if (screen === 'auth' || !user || !token) {
    return (
      <AuthView
        language={language}
        onSelectLanguage={(l) => void handleLanguageChange(l)}
        onAuthSuccess={handleAuthSuccess}
        onBackToSplash={() => setScreen('splash')}
      />
    );
  }

  // 4. AUTHENTICATED PORTAL (PATIENT / DOCTOR / ADMIN)
  const patientNavItems: Array<{ key: PatientTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'home', label: t(language, 'home'), icon: Home },
    { key: 'doctors', label: t(language, 'doctors'), icon: Stethoscope },
    { key: 'token', label: t(language, 'myToken'), icon: Ticket },
    { key: 'queue', label: t(language, 'liveQueue'), icon: Clock },
    { key: 'history', label: t(language, 'history'), icon: History },
    { key: 'notifications', label: t(language, 'notifications'), icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-20 md:pb-0">
      {/* Top 3-Zone Workspace Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              if (user.role === 'patient') setPatientTab('home');
              else setStaffViewQueue(false);
            }}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <BrandEmblem size={32} />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {t(language, 'appName')}
            </span>
          </button>

          {/* Zone 2: Single-line Navigation */}
          {user.role === 'patient' ? (
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
              {patientNavItems.map((item) => {
                const active = patientTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setPatientTab(item.key)}
                    className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-700 text-slate-900 font-semibold'
                        : 'border-transparent hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                    {item.key === 'notifications' && unreadNotifications > 0
                      ? ` (${unreadNotifications})`
                      : ''}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setStaffViewQueue(false)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                  !staffViewQueue
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {user.role === 'doctor' ? 'Doctor Console' : 'Admin Console'}
              </button>
              <button
                type="button"
                onClick={() => setStaffViewQueue(true)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                  staffViewQueue
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t(language, 'liveQueue')}
              </button>
            </nav>
          )}

          {/* Zone 3: User / Language / Sign Out */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50">
              <Globe className="w-3.5 h-3.5 text-teal-700" />
              <select
                value={language}
                onChange={(e) => void handleLanguageChange(e.target.value as LanguageCode)}
                aria-label="Language"
                className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <span className="hidden lg:inline text-xs text-slate-500 whitespace-nowrap">
              {user.name} · {t(language, user.role)}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t(language, 'logout')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7">
        {user.role === 'patient' ? (
          <>
            {patientTab === 'home' ? (
              <PatientHome
                language={language}
                user={user}
                departments={departments}
                doctors={doctors}
                myAppointments={myAppointments}
                unreadNotifications={unreadNotifications}
                onNavigate={setPatientTab}
                onSelectDepartment={(deptId) => {
                  setSelectedDeptFilter(deptId);
                  setPatientTab('doctors');
                }}
                onBookDoctor={(doc) => openBooking(doc)}
              />
            ) : null}

            {patientTab === 'doctors' ? (
              <DoctorsCatalog
                language={language}
                departments={departments}
                doctors={doctors}
                selectedDepartmentId={selectedDeptFilter}
                selectedDate={selectedDate}
                onSelectDepartmentId={setSelectedDeptFilter}
                onSelectDate={setSelectedDate}
                onBookDoctor={(doc, slot) => openBooking(doc, slot)}
              />
            ) : null}

            {patientTab === 'token' ? (
              <MyTokenView
                language={language}
                appointments={myAppointments}
                onViewQueue={(docId, dateStr) => {
                  setQueueDoctorId(docId);
                  setQueueDate(dateStr);
                  setPatientTab('queue');
                }}
                onBookNew={() => setPatientTab('doctors')}
              />
            ) : null}

            {patientTab === 'queue' ? (
              <LiveQueueView
                language={language}
                token={token}
                doctors={doctors}
                initialDoctorId={
                  queueDoctorId ||
                  myAppointments.find((a) => a.status === 'waiting' || a.status === 'consulting')?.doctor_id ||
                  doctors[0]?.id
                }
                initialDate={queueDate}
                liveRefreshTick={liveRefreshTick}
              />
            ) : null}

            {patientTab === 'history' ? (
              <AppointmentHistoryView
                language={language}
                token={token}
                appointments={myAppointments}
                onRefresh={() => void loadPatientData()}
                onBookNew={() => setPatientTab('doctors')}
              />
            ) : null}

            {patientTab === 'notifications' ? (
              <NotificationsView
                language={language}
                token={token}
                notifications={notifications}
                unreadCount={unreadNotifications}
                onRefresh={() => void loadPatientData()}
              />
            ) : null}
          </>
        ) : null}

        {user.role === 'doctor' ? (
          staffViewQueue ? (
            <LiveQueueView
              language={language}
              token={token}
              doctors={doctors}
              initialDoctorId={user.doctorId || doctors[0]?.id}
              liveRefreshTick={liveRefreshTick}
            />
          ) : (
            <DoctorDashboard language={language} token={token} liveRefreshTick={liveRefreshTick} />
          )
        ) : null}

        {user.role === 'admin' ? (
          staffViewQueue ? (
            <LiveQueueView
              language={language}
              token={token}
              doctors={doctors}
              liveRefreshTick={liveRefreshTick}
            />
          ) : (
            <AdminDashboard
              language={language}
              token={token}
              liveRefreshTick={liveRefreshTick}
              onCatalogChanged={() => void loadCatalog()}
            />
          )
        ) : null}
      </main>

      {/* Mobile Bottom Navigation for Patient (under 15% viewport height cap) */}
      {user.role === 'patient' ? (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-6 py-1.5 px-1">
          {patientNavItems.map((item) => {
            const Icon = item.icon;
            const active = patientTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setPatientTab(item.key)}
                className={`flex flex-col items-center justify-center py-1 text-[10px] font-medium cursor-pointer ${
                  active ? 'text-teal-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-[54px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      ) : (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-2 py-2 px-4 gap-2">
          <button
            type="button"
            onClick={() => setStaffViewQueue(false)}
            className={`py-2 text-xs font-semibold rounded-lg ${
              !staffViewQueue ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {user.role === 'doctor' ? 'Doctor Console' : 'Admin Console'}
          </button>
          <button
            type="button"
            onClick={() => setStaffViewQueue(true)}
            className={`py-2 text-xs font-semibold rounded-lg ${
              staffViewQueue ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t(language, 'liveQueue')}
          </button>
        </nav>
      )}

      {/* Booking & Online Payment Modal */}
      {bookingOpen && user.role === 'patient' ? (
        <BookingPaymentModal
          language={language}
          token={token}
          user={user}
          departments={departments}
          doctors={doctors}
          initialDoctor={bookingDoctor}
          initialDate={selectedDate}
          initialSlot={bookingSlot}
          onClose={() => setBookingOpen(false)}
          onSuccess={() => {
            void loadCatalog();
            void loadPatientData();
          }}
          onViewQueue={(docId) => {
            setQueueDoctorId(docId);
            setQueueDate(selectedDate);
            setPatientTab('queue');
          }}
        />
      ) : null}
    </div>
  );
}
