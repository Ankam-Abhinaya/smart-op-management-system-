import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  CalendarPlus,
  Clock,
  History,
  Search,
  Star,
  Ticket,
} from 'lucide-react';
import { t } from '../i18n';
import type { Appointment, Department, Doctor, LanguageCode, User } from '../types';
import { DoctorAvatar, StatusText } from './BrandAndAvatar';

interface PatientHomeProps {
  language: LanguageCode;
  user: User;
  departments: Department[];
  doctors: Doctor[];
  myAppointments: Appointment[];
  unreadNotifications: number;
  onNavigate: (tab: 'home' | 'doctors' | 'token' | 'queue' | 'history' | 'notifications') => void;
  onSelectDepartment: (deptId: number) => void;
  onBookDoctor: (doctor: Doctor) => void;
}

export function PatientHome({
  language,
  user,
  departments,
  doctors,
  myAppointments,
  unreadNotifications,
  onNavigate,
  onSelectDepartment,
  onBookDoctor,
}: PatientHomeProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const activeToken = useMemo(
    () =>
      myAppointments.find(
        (a) => a.status === 'consulting' || a.status === 'waiting' || a.status === 'pending'
      ) || null,
    [myAppointments]
  );

  const filteredDepartments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.floor_wing.toLowerCase().includes(q)
    );
  }, [departments, searchQuery]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return doctors.slice(0, 4);
    return doctors.filter(
      (doc) =>
        doc.name.toLowerCase().includes(q) ||
        doc.departmentName.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q)
    );
  }, [doctors, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Welcome & Active Token Hero Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-sm font-medium text-teal-700">
              {t(language, 'welcomeBack')}, {user.name}
              {user.patientHealthId ? (
                <span className="ml-2 font-mono-tabular text-xs text-slate-500">
                  · ID {user.patientHealthId}
                </span>
              ) : null}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Manage your outpatient visits and live OP queue
            </h1>
            <p className="text-sm text-slate-600 max-w-xl">
              Search specialists, book available time slots, pay consultation fees online, and track your real-time token position.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(language, 'searchPlaceholder')}
              className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* Active Token Summary Card */}
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-4">
          {activeToken ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-teal-300 font-medium">{t(language, 'myToken')}</p>
                  <p className="font-mono-tabular text-3xl font-bold tracking-tight mt-1">
                    {activeToken.token_number}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">
                    {activeToken.appointment_date} · {activeToken.time_slot}
                  </p>
                  <p className="text-xs font-medium text-teal-300 mt-1">
                    {activeToken.status === 'consulting'
                      ? 'In Consultation Now'
                      : `${activeToken.patientsAhead ?? 0} ${t(language, 'patientsAhead')}`}
                  </p>
                </div>
              </div>

              <div className="text-sm text-slate-300 space-y-1 border-t border-slate-800 pt-4">
                <p className="font-semibold text-white">{activeToken.doctorName}</p>
                <p className="text-slate-400">
                  {activeToken.departmentName} · {activeToken.floorWing}
                </p>
                <p className="text-teal-300 font-mono-tabular">
                  {t(language, 'estWaitTime')}: {activeToken.estimatedWaitMinutes ?? 0} {t(language, 'minutes')}
                </p>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('queue')}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {t(language, 'liveQueue')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('token')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {t(language, 'myToken')}
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-xs text-teal-300 font-medium">{t(language, 'myToken')}</p>
                <h2 className="font-display text-xl font-semibold mt-1">{t(language, 'noActiveToken')}</h2>
                <p className="text-sm text-slate-400 mt-2">
                  Choose a department and specialist below to receive an instant OP token and live queue tracking.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('doctors')}
                  className="px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {t(language, 'bookNow')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('queue')}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {t(language, 'liveQueue')}
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Quick Action Buttons */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('doctors')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <CalendarPlus className="w-5 h-5 text-teal-700 mb-2" />
          <p className="text-sm font-semibold text-slate-900">{t(language, 'bookAppointment')}</p>
          <p className="text-xs text-slate-500 mt-0.5">Select doctor & slot</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('token')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <Ticket className="w-5 h-5 text-teal-700 mb-2" />
          <p className="text-sm font-semibold text-slate-900">{t(language, 'myToken')}</p>
          <p className="text-xs text-slate-500 mt-0.5">Digital OP pass</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('queue')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <Clock className="w-5 h-5 text-teal-700 mb-2" />
          <p className="text-sm font-semibold text-slate-900">{t(language, 'liveQueue')}</p>
          <p className="text-xs text-slate-500 mt-0.5">Real-time tokens</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <History className="w-5 h-5 text-teal-700 mb-2" />
          <p className="text-sm font-semibold text-slate-900">{t(language, 'history')}</p>
          <p className="text-xs text-slate-500 mt-0.5">{myAppointments.length} records</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-4 text-left transition-colors cursor-pointer col-span-2 sm:col-span-1"
        >
          <Bell className="w-5 h-5 text-teal-700 mb-2" />
          <p className="text-sm font-semibold text-slate-900">{t(language, 'notifications')}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {unreadNotifications > 0 ? `${unreadNotifications} unread alerts` : 'SMS & queue alerts'}
          </p>
        </button>
      </section>

      {/* Hospital Departments */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">{t(language, 'departments')}</h2>
            <p className="text-sm text-slate-500">Select a specialty department to browse available doctors</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('doctors')}
            className="text-sm font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
          >
            {t(language, 'viewDoctors')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDepartments.map((dept) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => onSelectDepartment(dept.id)}
              className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-5 text-left transition-colors flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900">{dept.name}</h3>
                  <Activity className="w-4 h-4 text-teal-700 shrink-0" />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {dept.floor_wing} · Code {dept.code}
                </p>
                <p className="text-sm text-slate-600 mt-2.5 line-clamp-2">{dept.description}</p>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 pt-2 border-t border-slate-100">
                <span className="font-medium text-slate-700">{dept.doctorCount ?? 0} Doctors</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{dept.waitingToday ?? 0} in queue today</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured / Matched Doctors */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">{t(language, 'doctors')}</h2>
            <p className="text-sm text-slate-500">Consult experienced specialists with instant digital token issuance</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('doctors')}
            className="text-sm font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
          >
            All Doctors ({doctors.length})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDoctors.map((doc) => (
            <div
              key={doc.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4 min-w-0">
                <DoctorAvatar name={doc.name} photoUrl={doc.photoUrl} departmentName={doc.departmentName} />
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-slate-900 truncate">{doc.name}</h3>
                  <p className="text-xs text-teal-700 font-medium">
                    {doc.departmentName} · {doc.qualification}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5">
                    <span>{doc.experienceYears} yrs exp</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {doc.rating}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular font-semibold text-slate-900">₹{doc.consultationFee}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!doc.isAvailable}
                onClick={() => onBookDoctor(doc)}
                className="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {doc.isAvailable ? t(language, 'bookAppointment') : 'Unavailable'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Appointments Preview */}
      {myAppointments.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Recent Appointments</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-sm font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {myAppointments.slice(0, 3).map((appt) => (
              <div key={appt.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-mono-tabular font-bold text-slate-900">{appt.token_number}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="font-medium text-slate-800">{appt.doctorName}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="text-slate-500">
                    {appt.appointment_date} at {appt.time_slot}
                  </span>
                </div>
                <StatusText status={appt.status} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
