import React, { useMemo, useState } from 'react';
import { BellRing, FileText, Receipt, XCircle } from 'lucide-react';
import { apiFetch } from '../api';
import { t } from '../i18n';
import type { Appointment, LanguageCode } from '../types';
import { StatusText } from './BrandAndAvatar';
import { ReceiptModal } from './ReceiptModal';

interface AppointmentHistoryViewProps {
  language: LanguageCode;
  token: string;
  appointments: Appointment[];
  onRefresh: () => void;
  onBookNew: () => void;
}

export function AppointmentHistoryView({
  language,
  token,
  appointments,
  onRefresh,
  onBookNew,
}: AppointmentHistoryViewProps) {
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [receiptAppt, setReceiptAppt] = useState<Appointment | null>(null);

  const filtered = useMemo(() => {
    return appointments.filter((a) => {
      if (filter === 'upcoming') {
        return a.status === 'pending' || a.status === 'waiting' || a.status === 'consulting';
      }
      if (filter === 'completed') return a.status === 'completed';
      if (filter === 'cancelled') return a.status === 'cancelled' || a.status === 'skipped';
      return true;
    });
  }, [appointments, filter]);

  const handleCancel = async (id: number) => {
    setBusyId(id);
    setFeedback('');
    try {
      await apiFetch(`/api/appointments/${id}/cancel`, { method: 'POST' }, token);
      setFeedback('Appointment cancelled and SMS confirmation sent.');
      onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemind = async (id: number) => {
    setBusyId(id);
    setFeedback('');
    try {
      await apiFetch(`/api/appointments/${id}/remind`, { method: 'POST' }, token);
      setFeedback('Appointment SMS reminder dispatched to your registered mobile number.');
      onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to send reminder.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t(language, 'history')}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review upcoming bookings, completed consultation notes, prescriptions, and cancelled visits.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              ['all', 'All'],
              ['upcoming', 'Upcoming'],
              ['completed', t(language, 'completed')],
              ['cancelled', t(language, 'cancelled')],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                filter === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback ? (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {feedback}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-slate-700 font-medium">No appointments found under this filter.</p>
          <button
            type="button"
            onClick={onBookNew}
            className="px-4 py-2 bg-teal-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            {t(language, 'bookAppointment')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((appt) => {
            const isUpcoming =
              appt.status === 'pending' || appt.status === 'waiting' || appt.status === 'consulting';
            return (
              <div
                key={appt.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-tabular text-base font-bold text-slate-900">
                        {appt.token_number}
                      </span>
                      <span className="text-slate-300">·</span>
                      <StatusText status={appt.status} language={language} />
                      <span className="text-slate-300">·</span>
                      <span className="font-mono-tabular text-xs text-slate-500">
                        {appt.appointment_date} at {appt.time_slot}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                      {appt.doctorName}
                    </h3>
                    <p className="text-xs text-teal-700 font-medium">
                      {appt.departmentName} · {appt.floorWing}
                    </p>
                  </div>

                  <div className="text-left sm:text-right text-sm">
                    <p className="font-mono-tabular font-bold text-slate-900">
                      ₹{appt.paidAmount ?? appt.consultationFee ?? 0}
                    </p>
                    <p className="text-xs text-slate-500">
                      {appt.paymentMethod || 'UPI'} · {appt.receiptNumber || 'Paid'}
                    </p>
                  </div>
                </div>

                {appt.symptoms ? (
                  <p className="text-sm text-slate-600">
                    <span className="font-medium text-slate-800">Reason:</span> {appt.symptoms}
                  </p>
                ) : null}

                {appt.consultation_notes || appt.prescription_summary ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm space-y-1.5">
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-teal-700" />
                      <span>Consultation Summary</span>
                    </p>
                    {appt.consultation_notes ? (
                      <p className="text-slate-700">Notes: {appt.consultation_notes}</p>
                    ) : null}
                    {appt.prescription_summary ? (
                      <p className="text-slate-700">Prescription: {appt.prescription_summary}</p>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setReceiptAppt(appt)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>{t(language, 'viewReceipt')}</span>
                  </button>

                  {isUpcoming ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === appt.id}
                        onClick={() => void handleRemind(appt.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5 text-teal-700" />
                        <span>{t(language, 'sendReminder')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === appt.id || appt.status === 'consulting'}
                        onClick={() => void handleCancel(appt.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 hover:bg-red-50 text-red-700 text-xs font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t(language, 'cancelAppointment')}</span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {receiptAppt ? (
        <ReceiptModal
          language={language}
          appointment={receiptAppt}
          onClose={() => setReceiptAppt(null)}
        />
      ) : null}
    </div>
  );
}
