import React, { useState } from 'react';
import { Clock, MapPin, Receipt, Ticket } from 'lucide-react';
import { t } from '../i18n';
import type { Appointment, LanguageCode } from '../types';
import { StatusText } from './BrandAndAvatar';
import { ReceiptModal } from './ReceiptModal';

interface MyTokenViewProps {
  language: LanguageCode;
  appointments: Appointment[];
  onViewQueue: (doctorId: number, date: string) => void;
  onBookNew: () => void;
}

export function MyTokenView({
  language,
  appointments,
  onViewQueue,
  onBookNew,
}: MyTokenViewProps) {
  const [receiptAppt, setReceiptAppt] = useState<Appointment | null>(null);
  const activeTokens = appointments.filter(
    (a) => a.status === 'consulting' || a.status === 'waiting' || a.status === 'pending'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t(language, 'myToken')}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Your active outpatient tokens, live queue position, and estimated consultation wait time.
          </p>
        </div>
        <button
          type="button"
          onClick={onBookNew}
          className="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
        >
          {t(language, 'bookAppointment')}
        </button>
      </div>

      {activeTokens.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <Ticket className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">{t(language, 'noActiveToken')}</h2>
            <p className="text-sm text-slate-500 mt-1">
              Book an appointment with a specialist to automatically generate a digital OP token.
            </p>
          </div>
          <button
            type="button"
            onClick={onBookNew}
            className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            {t(language, 'bookNow')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {activeTokens.map((tok) => (
            <div
              key={tok.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div className="bg-slate-900 text-white p-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-teal-300">Digital OP Token</p>
                  <p className="font-mono-tabular text-4xl font-bold tracking-tight mt-1">{tok.token_number}</p>
                  <p className="text-xs text-slate-300 mt-2">
                    Patient: {tok.patient_name} ({tok.patient_age}y)
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400">Queue Position</span>
                  <p className="font-mono-tabular text-2xl font-bold text-teal-300 mt-0.5">
                    #{tok.queuePosition || 1}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {tok.status === 'consulting'
                      ? t(language, 'status_consulting')
                      : `${tok.patientsAhead ?? 0} ${t(language, 'patientsAhead')}`}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">{tok.doctorName}</h3>
                    <p className="text-sm text-teal-700 font-medium">
                      {tok.departmentName} · {tok.doctorQualification}
                    </p>
                  </div>
                  <StatusText status={tok.status} language={language} />
                </div>

                <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Appointment Date & Time</p>
                    <p className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                      {tok.appointment_date} · {tok.time_slot}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{t(language, 'estWaitTime')}</p>
                    <p className="font-mono-tabular font-semibold text-teal-700 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {tok.status === 'consulting'
                        ? 'Your turn now'
                        : `${tok.estimatedWaitMinutes ?? 0} ${t(language, 'minutes')}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {tok.hospitalName} ({tok.floorWing})
                  </span>
                  {tok.receiptNumber ? (
                    <span className="font-mono-tabular text-slate-500">Receipt: {tok.receiptNumber}</span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setReceiptAppt(tok)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>{t(language, 'viewReceipt')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewQueue(tok.doctor_id, tok.appointment_date)}
                    className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    View Live Queue
                  </button>
                </div>
              </div>
            </div>
          ))}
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
