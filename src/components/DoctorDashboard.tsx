import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FileText,
  PhoneCall,
  Power,
  SkipForward,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { t } from '../i18n';
import type { Appointment, AppointmentStatus, LanguageCode } from '../types';
import { DoctorAvatar, StatusText } from './BrandAndAvatar';

interface DoctorDashboardProps {
  language: LanguageCode;
  token: string;
  liveRefreshTick: number;
}

interface DoctorOverview {
  doctor: {
    id: number;
    name: string;
    photo_url: string;
    qualification: string;
    specialization: string;
    experience_years: number;
    departmentName: string;
    floorWing: string;
    consultation_fee: number;
    timings: string;
    is_available: number;
  };
  today: string;
  todayAppointments: Appointment[];
  history: Appointment[];
}

export function DoctorDashboard({ language, token, liveRefreshTick }: DoctorDashboardProps) {
  const [data, setData] = useState<DoctorOverview | null>(null);
  const [tab, setTab] = useState<'queue' | 'history'>('queue');
  const [notes, setNotes] = useState('');
  const [prescription, setPrescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editRx, setEditRx] = useState('');
  const [editStatus, setEditStatus] = useState<AppointmentStatus>('completed');

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<DoctorOverview>('/api/doctor/overview', {}, token);
      setData(res);
    } catch {
      // ignore transient
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, liveRefreshTick]);

  const currentConsulting = useMemo(
    () => data?.todayAppointments.find((a) => a.status === 'consulting') || null,
    [data]
  );

  const waitingList = useMemo(
    () => data?.todayAppointments.filter((a) => a.status === 'waiting' || a.status === 'pending') || [],
    [data]
  );

  const handleCallNext = async () => {
    setBusy(true);
    setFeedback('');
    try {
      const res = await apiFetch<{ completedToken: string | null; calledToken: string | null }>(
        '/api/doctor/call-next',
        {
          method: 'POST',
          body: JSON.stringify({ notes, prescription }),
        },
        token
      );
      setNotes('');
      setPrescription('');
      if (res.calledToken) {
        setFeedback(`Called Token ${res.calledToken}. SMS & turn alerts dispatched.`);
      } else if (res.completedToken) {
        setFeedback(`Completed Token ${res.completedToken}. No more patients waiting.`);
      } else {
        setFeedback('No waiting patients in today’s queue.');
      }
      await loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAvailability = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await apiFetch(
        '/api/doctor/availability',
        {
          method: 'PATCH',
          body: JSON.stringify({ isAvailable: !data.doctor.is_available }),
        },
        token
      );
      await loadOverview();
    } finally {
      setBusy(false);
    }
  };

  const quickUpdateStatus = async (apptId: number, status: AppointmentStatus) => {
    setBusy(true);
    setFeedback('');
    try {
      await apiFetch(
        `/api/doctor/appointments/${apptId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        token
      );
      setFeedback(`Updated appointment status to ${status}.`);
      await loadOverview();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const openNotesModal = (appt: Appointment) => {
    setEditingAppt(appt);
    setEditNotes(appt.consultation_notes || '');
    setEditRx(appt.prescription_summary || '');
    setEditStatus(appt.status);
  };

  const saveNotesModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAppt) return;
    setBusy(true);
    try {
      await apiFetch(
        `/api/doctor/appointments/${editingAppt.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: editStatus,
            consultationNotes: editNotes,
            prescriptionSummary: editRx,
          }),
        },
        token
      );
      setEditingAppt(null);
      setFeedback('Consultation notes and queue status saved.');
      await loadOverview();
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        Loading Doctor Workspace...
      </div>
    );
  }

  const completedTodayCount = data.todayAppointments.filter((a) => a.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Doctor Profile Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <DoctorAvatar
            name={data.doctor.name}
            photoUrl={data.doctor.photo_url}
            departmentName={data.doctor.departmentName}
            sizeClass="w-20 h-20"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">{data.doctor.name}</h1>
            <p className="text-sm text-teal-700 font-medium">
              {data.doctor.departmentName} · {data.doctor.specialization}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {data.doctor.qualification} · {data.doctor.floorWing} · {data.doctor.timings}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="grid grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center">
            <div>
              <p className="text-xs text-slate-500">Today</p>
              <p className="font-mono-tabular text-lg font-bold text-slate-900">
                {data.todayAppointments.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Waiting</p>
              <p className="font-mono-tabular text-lg font-bold text-amber-700">{waitingList.length}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Done</p>
              <p className="font-mono-tabular text-lg font-bold text-emerald-700">{completedTodayCount}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleAvailability()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
              data.doctor.is_available
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{data.doctor.is_available ? 'Available for OP' : 'On Break'}</span>
          </button>
        </div>
      </section>

      {feedback ? (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {feedback}
        </div>
      ) : null}

      {/* Current Queue Action Desk */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-teal-300 font-medium">{t(language, 'currentlyConsulting')}</p>
            {currentConsulting ? (
              <div className="mt-2 space-y-2">
                <p className="font-mono-tabular text-4xl font-bold">{currentConsulting.token_number}</p>
                <p className="text-base font-semibold text-white">
                  {currentConsulting.patient_name} ({currentConsulting.patient_age}y)
                </p>
                <p className="text-xs text-slate-400">
                  Mobile: {currentConsulting.patient_mobile} · Slot {currentConsulting.time_slot}
                </p>
                {currentConsulting.symptoms ? (
                  <p className="text-sm text-slate-300 bg-slate-800/80 rounded-lg p-3 mt-2">
                    Symptoms: {currentConsulting.symptoms}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-3">
                <p className="font-display text-xl font-semibold text-slate-300">Room Idle</p>
                <p className="text-sm text-slate-400 mt-1">
                  {waitingList.length > 0
                    ? `Next waiting: ${waitingList[0].token_number} (${waitingList[0].patient_name})`
                    : 'No patients currently waiting.'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={busy || (!currentConsulting && waitingList.length === 0)}
            onClick={() => void handleCallNext()}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" />
            <span>
              {currentConsulting
                ? waitingList.length > 0
                  ? `Complete & ${t(language, 'callNextPatient')} (${waitingList[0].token_number})`
                  : 'Complete Current Consultation'
                : waitingList.length > 0
                  ? `${t(language, 'callNextPatient')} (${waitingList[0].token_number})`
                  : t(language, 'callNextPatient')}
            </span>
          </button>
        </div>

        {/* Quick Clinical Notes for Current Patient */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-700" />
              <span>Consultation Notes & Prescription (Attached on Call Next)</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Clinical Observations</label>
              <textarea
                rows={4}
                placeholder="Vitals, diagnosis notes, follow-up advice..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Prescription Summary</label>
              <textarea
                rows={4}
                placeholder="Medications, dosage, duration..."
                value={prescription}
                onChange={(e) => setPrescription(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Clicking “Complete & Call Next Patient” saves these notes to the current patient’s history and alerts the next waiting patient via SMS & live queue.
          </p>
        </div>
      </section>

      {/* Tabs: Today's Queue vs Consultation History */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg cursor-pointer ${
            tab === 'queue' ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>
            {t(language, 'todayAppointments')} ({data.todayAppointments.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg cursor-pointer ${
            tab === 'history' ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>
            {t(language, 'consultationHistory')} ({data.history.length})
          </span>
        </button>
      </div>

      {/* Today's Queue Table */}
      {tab === 'queue' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {data.todayAppointments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No appointments scheduled for today ({data.today}).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Token</th>
                    <th className="py-3 px-4 font-semibold">Patient</th>
                    <th className="py-3 px-4 font-semibold">Slot</th>
                    <th className="py-3 px-4 font-semibold">Symptoms</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Queue Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.todayAppointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono-tabular font-bold text-slate-900">
                        {appt.token_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">
                          {appt.patient_name} ({appt.patient_age}y)
                        </p>
                        <p className="text-xs text-slate-500 font-mono-tabular">{appt.patient_mobile}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-slate-700">{appt.time_slot}</td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                        {appt.symptoms || 'Routine visit'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={appt.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {appt.status === 'waiting' || appt.status === 'pending' || appt.status === 'skipped' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void quickUpdateStatus(appt.id, 'consulting')}
                              className="px-2.5 py-1 text-xs font-medium bg-teal-700 hover:bg-teal-800 text-white rounded-md cursor-pointer"
                            >
                              Call
                            </button>
                          ) : null}

                          {appt.status !== 'completed' && appt.status !== 'cancelled' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void quickUpdateStatus(appt.id, 'completed')}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md cursor-pointer"
                              title="Mark Completed"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          ) : null}

                          {appt.status === 'waiting' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void quickUpdateStatus(appt.id, 'skipped')}
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                              title="Skip Token"
                            >
                              <SkipForward className="w-4 h-4" />
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => openNotesModal(appt)}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-md cursor-pointer"
                          >
                            Notes / Status
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Consultation History */
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {data.history.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No consultation history recorded yet.</div>
          ) : (
            data.history.map((item) => (
              <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-tabular font-bold text-slate-900">{item.token_number}</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-semibold text-slate-900">
                      {item.patient_name} ({item.patient_age}y)
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono-tabular text-xs text-slate-500">
                      {item.appointment_date} {item.time_slot}
                    </span>
                  </div>
                  {item.consultation_notes ? (
                    <p className="text-sm text-slate-700">Notes: {item.consultation_notes}</p>
                  ) : null}
                  {item.prescription_summary ? (
                    <p className="text-sm text-teal-800">Rx: {item.prescription_summary}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusText status={item.status} />
                  <button
                    type="button"
                    onClick={() => openNotesModal(item)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Edit Notes
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Consultation Notes / Status Modal */}
      {editingAppt ? (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingAppt.token_number} · {editingAppt.patient_name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAppt(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveNotesModal} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Queue Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as AppointmentStatus)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="waiting">Waiting</option>
                  <option value="consulting">Consulting</option>
                  <option value="completed">Completed</option>
                  <option value="skipped">Skipped</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Consultation Notes</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Prescription Summary</label>
                <textarea
                  rows={3}
                  value={editRx}
                  onChange={(e) => setEditRx(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAppt(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
