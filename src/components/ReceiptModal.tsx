import React from 'react';
import { CheckCircle2, Download, Printer, X } from 'lucide-react';
import { t } from '../i18n';
import type { Appointment, LanguageCode } from '../types';

interface ReceiptModalProps {
  language: LanguageCode;
  appointment: Appointment;
  onClose: () => void;
}

export function ReceiptModal({ language, appointment, onClose }: ReceiptModalProps) {
  const handleDownload = () => {
    const receiptText = [
      '========================================',
      '      PRANAOP SMART HOSPITAL RECEIPT    ',
      '========================================',
      `Receipt No     : ${appointment.receiptNumber || 'N/A'}`,
      `Transaction ID : ${appointment.transactionId || 'N/A'}`,
      `Paid At        : ${appointment.paidAt ? new Date(appointment.paidAt).toLocaleString() : appointment.appointment_date}`,
      `Payment Method : ${appointment.paymentMethod || 'UPI'} (${appointment.paymentDetail || 'Paid'})`,
      '----------------------------------------',
      `OP Token       : ${appointment.token_number}`,
      `Patient        : ${appointment.patient_name} (${appointment.patient_age} yrs)`,
      `Mobile         : ${appointment.patient_mobile}`,
      `Doctor         : ${appointment.doctorName || ''}`,
      `Department     : ${appointment.departmentName || ''} (${appointment.floorWing || ''})`,
      `Date & Slot    : ${appointment.appointment_date} at ${appointment.time_slot}`,
      '----------------------------------------',
      `Total Paid     : INR ${appointment.paidAmount ?? appointment.consultationFee ?? 0}`,
      '========================================',
    ].join('\n');

    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${appointment.receiptNumber || appointment.token_number}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalPaid = appointment.paidAmount ?? (appointment.consultationFee ? appointment.consultationFee + 20 : 0);
  const consultFee = appointment.consultationFee ?? Math.max(0, totalPaid - 20);
  const platformFee = Math.max(0, totalPaid - consultFee);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold text-teal-700">PranaCare Multi-Specialty Hospital</p>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              Official OP Payment Receipt
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <div>
            <p className="font-semibold">Payment Verified</p>
            <p className="text-xs text-emerald-800 font-mono-tabular">
              {appointment.receiptNumber || 'REC-PAID'} · {appointment.transactionId || 'TXN-VERIFIED'}
            </p>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">OP Token Number</span>
            <span className="font-mono-tabular font-bold text-slate-900">{appointment.token_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Patient</span>
            <span className="font-medium text-slate-900">
              {appointment.patient_name} ({appointment.patient_age}y)
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Mobile</span>
            <span className="font-mono-tabular text-slate-800">{appointment.patient_mobile}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Doctor & Wing</span>
            <span className="text-right text-slate-900">
              {appointment.doctorName} · {appointment.departmentName}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Appointment Slot</span>
            <span className="font-mono-tabular text-slate-900">
              {appointment.appointment_date} · {appointment.time_slot}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2">
            <span className="text-slate-500">Payment Mode</span>
            <span className="text-slate-900">
              {appointment.paymentMethod || 'UPI'} ({appointment.paymentDetail || 'Verified'})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">{t(language, 'consultationFee')}</span>
            <span className="font-mono-tabular text-slate-900">₹{consultFee}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">OP Registration Fee</span>
            <span className="font-mono-tabular text-slate-900">₹{platformFee}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <span>Total Paid</span>
            <span className="font-mono-tabular text-teal-700">₹{totalPaid}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t(language, 'downloadReceipt')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
