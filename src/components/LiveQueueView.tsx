import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, RefreshCw, Stethoscope, Users } from 'lucide-react';
import { apiFetch, getTodayIso } from '../api';
import { t } from '../i18n';
import type { Doctor, LanguageCode, LiveQueueResponse } from '../types';
import { StatusText } from './BrandAndAvatar';

interface LiveQueueViewProps {
  language: LanguageCode;
  token: string | null;
  doctors: Doctor[];
  initialDoctorId?: number | null;
  initialDate?: string;
  liveRefreshTick: number;
}

export function LiveQueueView({
  language,
  token,
  doctors,
  initialDoctorId,
  initialDate,
  liveRefreshTick,
}: LiveQueueViewProps) {
  const [doctorId, setDoctorId] = useState<number>(initialDoctorId || doctors[0]?.id || 1);
  const [date, setDate] = useState<string>(initialDate || getTodayIso());
  const [queue, setQueue] = useState<LiveQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialDoctorId) setDoctorId(initialDoctorId);
  }, [initialDoctorId]);

  useEffect(() => {
    if (initialDate) setDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    if (!doctorId && doctors.length > 0) {
      setDoctorId(doctors[0].id);
    }
  }, [doctors, doctorId]);

  const fetchQueue = useCallback(async () => {
    if (!doctorId) return;
    try {
      const data = await apiFetch<LiveQueueResponse>(
        `/api/queue?doctorId=${doctorId}&date=${encodeURIComponent(date)}`,
        {},
        token
      );
      setQueue(data);
    } catch {
      // Keep previous view on transient error
    } finally {
      setLoading(false);
    }
  }, [doctorId, date, token]);

  useEffect(() => {
    setLoading(true);
    void fetchQueue();
  }, [fetchQueue, liveRefreshTick]);

  return (
    <div className="space-y-6">
      {/* Header & Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700">{t(language, 'liveSync')}</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
            {t(language, 'liveQueue')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time token progression synchronized directly with doctor consultations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
            <Stethoscope className="w-4 h-4 text-teal-700 shrink-0" />
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(Number(e.target.value))}
              className="text-sm bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.departmentName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
            <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-sm bg-transparent text-slate-800 font-mono-tabular focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => void fetchQueue()}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-600 cursor-pointer"
            title="Refresh Queue"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading && !queue ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          Loading live queue board...
        </div>
      ) : queue ? (
        <>
          {/* Logged-in Patient Queue Position Banner */}
          {queue.myStatus ? (
            <div className="bg-teal-700 text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-teal-100 font-medium">Your Active Token</p>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="font-mono-tabular text-3xl font-bold">{queue.myStatus.tokenNumber}</span>
                  <span className="text-sm text-teal-100">
                    {queue.myStatus.status === 'consulting'
                      ? 'Doctor is calling you now!'
                      : `${t(language, 'yourPosition')}: #${queue.myStatus.position}`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-6 text-sm">
                <div>
                  <p className="text-xs text-teal-200">{t(language, 'patientsAhead')}</p>
                  <p className="font-mono-tabular text-2xl font-bold">{queue.myStatus.patientsAhead}</p>
                </div>
                <div>
                  <p className="text-xs text-teal-200">{t(language, 'estWaitTime')}</p>
                  <p className="font-mono-tabular text-2xl font-bold">
                    {queue.myStatus.estimatedWaitMinutes} {t(language, 'minutes')}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Primary Queue Display: Currently Consulting + Next Token + Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-teal-300">{t(language, 'currentlyConsulting')}</span>
                <span className="text-xs text-slate-400">{queue.doctor.floorWing}</span>
              </div>
              {queue.currentlyConsulting ? (
                <div>
                  <p className="font-mono-tabular text-5xl font-bold tracking-tight text-white">
                    {queue.currentlyConsulting.tokenNumber}
                  </p>
                  <p className="text-sm text-slate-300 mt-2">
                    {queue.currentlyConsulting.patientDisplay} · Slot {queue.currentlyConsulting.timeSlot}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-display text-2xl font-semibold text-slate-300">No Active Token</p>
                  <p className="text-xs text-slate-400 mt-1">Waiting for doctor to call next token</p>
                </div>
              )}
              <div className="text-xs text-slate-400 border-t border-slate-800 pt-3">
                {queue.doctor.name} · {queue.doctor.departmentName}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4">
              <span className="text-xs font-semibold text-amber-700">{t(language, 'nextToken')}</span>
              {queue.nextToken ? (
                <div>
                  <p className="font-mono-tabular text-4xl font-bold text-slate-900">
                    {queue.nextToken.tokenNumber}
                  </p>
                  <p className="text-sm text-slate-600 mt-2">
                    {queue.nextToken.patientDisplay} · Slot {queue.nextToken.timeSlot}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-display text-xl font-semibold text-slate-500">Queue Clear</p>
                  <p className="text-xs text-slate-400 mt-1">No patients currently waiting</p>
                </div>
              )}
              <p className="text-xs text-slate-500 border-t border-slate-100 pt-3 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Avg. {queue.doctor.avgConsultMinutes} mins per consultation
              </p>
            </div>

            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-6 grid grid-cols-2 lg:grid-cols-1 gap-4">
              <div>
                <p className="text-xs text-slate-500">Waiting / Pending</p>
                <p className="font-mono-tabular text-2xl font-bold text-amber-700 mt-0.5">{queue.counts.waiting}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t(language, 'completed')}</p>
                <p className="font-mono-tabular text-2xl font-bold text-emerald-700 mt-0.5">
                  {queue.counts.completed}
                </p>
              </div>
            </div>
          </div>

          {/* Waiting & Completed Token Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Waiting Patients */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-700" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {t(language, 'waitingPatients')} ({queue.waitingList.length})
                  </h2>
                </div>
              </div>
              {queue.waitingList.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No waiting patients in this queue.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {queue.waitingList.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`px-5 py-3.5 flex items-center justify-between gap-4 text-sm ${
                        entry.isMine ? 'bg-teal-50/70' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-tabular text-xs font-semibold text-slate-400 w-5">
                          #{idx + 1}
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900">{entry.tokenNumber}</span>
                        <span className="text-slate-600 truncate">
                          {entry.patientDisplay} {entry.isMine ? '(You)' : ''}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono-tabular text-xs text-slate-500">{entry.timeSlot}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completed & Skipped Tokens */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900">
                  {t(language, 'completedTokens')} ({queue.completedList.length})
                </h2>
              </div>
              {queue.completedList.length === 0 && queue.skippedList.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No consultations completed yet for {queue.date}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {[...queue.completedList, ...queue.skippedList].map((entry) => (
                    <div
                      key={entry.id}
                      className={`px-5 py-3.5 flex items-center justify-between gap-4 text-sm ${
                        entry.isMine ? 'bg-teal-50/70' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-tabular font-bold text-slate-900">{entry.tokenNumber}</span>
                        <span className="text-slate-600 truncate">{entry.patientDisplay}</span>
                      </div>
                      <StatusText status={entry.status} language={language} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
