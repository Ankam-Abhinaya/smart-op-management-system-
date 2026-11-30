import React, { useEffect, useMemo, useState } from 'react';
import {
  Building,
  CheckCircle2,
  CreditCard,
  Download,
  Landmark,
  Smartphone,
  Ticket,
  X,
} from 'lucide-react';
import { apiFetch, getNextDays } from '../api';
import { t } from '../i18n';
import type { Department, Doctor, LanguageCode, User } from '../types';

interface BookingPaymentModalProps {
  language: LanguageCode;
  token: string;
  user: User;
  departments: Department[];
  doctors: Doctor[];
  initialDoctor: Doctor | null;
  initialDate: string;
  initialSlot?: string;
  onClose: () => void;
  onSuccess: () => void;
  onViewQueue: (doctorId: number) => void;
}

interface BookingResult {
  appointment: {
    id: number;
    tokenNumber: string;
    doctorId: number;
    doctorName: string;
    departmentName: string;
    floorWing: string;
    appointmentDate: string;
    timeSlot: string;
    patientName: string;
    patientAge: number;
    patientMobile: string;
    symptoms: string;
    patientsAhead: number;
    estimatedWaitMinutes: number;
  };
  receipt: {
    receiptNumber: string;
    transactionId: string;
    amount: number;
    consultationFee: number;
    platformFee: number;
    method: string;
    methodDetail: string;
    paidAt: string;
  };
}

export function BookingPaymentModal({
  language,
  token,
  user,
  departments,
  doctors,
  initialDoctor,
  initialDate,
  initialSlot,
  onClose,
  onSuccess,
  onViewQueue,
}: BookingPaymentModalProps) {
  const [step, setStep] = useState<'booking' | 'payment' | 'confirmed'>('booking');
  const [selectedDeptId, setSelectedDeptId] = useState<number>(
    initialDoctor?.departmentId || departments[0]?.id || 1
  );
  const [selectedDoctorId, setSelectedDoctorId] = useState<number>(
    initialDoctor?.id || doctors[0]?.id || 1
  );
  const [appointmentDate, setAppointmentDate] = useState<string>(initialDate);
  const [timeSlot, setTimeSlot] = useState<string>(initialSlot || '');
  const [patientName, setPatientName] = useState<string>(user.name || '');
  const [patientAge, setPatientAge] = useState<string>(user.age ? String(user.age) : '30');
  const [patientMobile, setPatientMobile] = useState<string>(user.mobile || '');
  const [symptoms, setSymptoms] = useState<string>('');

  // Dynamic booked slots for chosen doctor + date
  const [liveBookedSlots, setLiveBookedSlots] = useState<string[]>([]);

  // Payment fields
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [upiId, setUpiId] = useState('patient@okaxis');
  const [cardNumber, setCardNumber] = useState('4532 8812 3409 4821');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('***');
  const [bankName, setBankName] = useState('HDFC Bank');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  const nextDays = useMemo(() => getNextDays(7), []);

  const deptDoctors = useMemo(
    () => doctors.filter((d) => d.departmentId === selectedDeptId),
    [doctors, selectedDeptId]
  );

  const activeDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) || deptDoctors[0] || doctors[0],
    [doctors, selectedDoctorId, deptDoctors]
  );

  useEffect(() => {
    if (!activeDoctor) return;
    apiFetch<Doctor[]>(`/api/doctors?date=${encodeURIComponent(appointmentDate)}`)
      .then((list) => {
        const match = list.find((d) => d.id === activeDoctor.id);
        setLiveBookedSlots(match?.bookedSlots || []);
      })
      .catch(() => {
        setLiveBookedSlots(activeDoctor.bookedSlots || []);
      });
  }, [activeDoctor?.id, appointmentDate]);

  const handleDepartmentChange = (newDeptId: number) => {
    setSelectedDeptId(newDeptId);
    const firstInDept = doctors.find((d) => d.departmentId === newDeptId);
    if (firstInDept) {
      setSelectedDoctorId(firstInDept.id);
      setTimeSlot('');
    }
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!timeSlot) {
      setError('Please select an available time slot.');
      return;
    }
    if (liveBookedSlots.includes(timeSlot)) {
      setError('That time slot is already booked. Please choose another slot.');
      return;
    }
    setStep('payment');
  };

  const handleConfirmAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoctor) return;
    setError('');
    setSubmitting(true);

    let paymentDetail = '';
    if (paymentMethod === 'UPI') {
      paymentDetail = upiId.trim() || 'UPI Instant Pay';
    } else if (paymentMethod === 'Card') {
      const cleanDigits = cardNumber.replace(/\D/g, '');
      paymentDetail = `Card **** ${cleanDigits.slice(-4) || '4821'}`;
    } else {
      paymentDetail = `${bankName} NetBanking`;
    }

    try {
      const result = await apiFetch<BookingResult>(
        '/api/appointments/book',
        {
          method: 'POST',
          body: JSON.stringify({
            doctorId: activeDoctor.id,
            appointmentDate,
            timeSlot,
            patientName,
            patientAge: Number(patientAge),
            patientMobile,
            symptoms,
            paymentMethod,
            paymentDetail,
          }),
        },
        token
      );
      setBookingResult(result);
      setStep('confirmed');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment or booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReceipt = () => {
    if (!bookingResult) return;
    const { appointment: a, receipt: r } = bookingResult;
    const receiptText = [
      '========================================',
      '      PRANAOP SMART HOSPITAL RECEIPT    ',
      '========================================',
      `Receipt No     : ${r.receiptNumber}`,
      `Transaction ID : ${r.transactionId}`,
      `Paid At        : ${new Date(r.paidAt).toLocaleString()}`,
      `Payment Method : ${r.method} (${r.methodDetail})`,
      '----------------------------------------',
      `OP Token       : ${a.tokenNumber}`,
      `Patient        : ${a.patientName} (${a.patientAge} yrs)`,
      `Mobile         : ${a.patientMobile}`,
      `Doctor         : ${a.doctorName}`,
      `Department     : ${a.departmentName} (${a.floorWing})`,
      `Date & Slot    : ${a.appointmentDate} at ${a.timeSlot}`,
      '----------------------------------------',
      `Consult Fee    : INR ${r.consultationFee}`,
      `OP Reg Fee     : INR ${r.platformFee}`,
      `Total Paid     : INR ${r.amount}`,
      '========================================',
    ].join('\n');

    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${r.receiptNumber}-${a.tokenNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const consultationFee = activeDoctor?.consultationFee || 500;
  const platformFee = 20;
  const totalFee = consultationFee + platformFee;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              {step === 'booking'
                ? t(language, 'bookAppointment')
                : step === 'payment'
                  ? 'Online Consultation Payment'
                  : t(language, 'paymentSuccess')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {step === 'booking'
                ? 'Step 1 of 2 · Select slot & confirm patient details'
                : step === 'payment'
                  ? 'Step 2 of 2 · Complete payment to generate your OP token'
                  : 'Token issued & SMS confirmation sent'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error ? (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
        ) : null}

        {/* STEP 1: APPOINTMENT BOOKING */}
        {step === 'booking' && activeDoctor ? (
          <form onSubmit={handleProceedToPayment} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {t(language, 'departments')}
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => handleDepartmentChange(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Select Doctor</label>
                <select
                  value={activeDoctor.id}
                  onChange={(e) => {
                    setSelectedDoctorId(Number(e.target.value));
                    setTimeSlot('');
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {deptDoctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name} (₹{doc.consultationFee})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Appointment Date</label>
                <select
                  value={appointmentDate}
                  onChange={(e) => {
                    setAppointmentDate(e.target.value);
                    setTimeSlot('');
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {nextDays.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 flex flex-col justify-center">
                <span className="text-xs text-slate-500">{activeDoctor.floorWing}</span>
                <span className="text-sm font-semibold text-slate-900">
                  Fee: ₹{activeDoctor.consultationFee} (+₹20 OP Reg)
                </span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Select Available Time Slot *</label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {activeDoctor.slots.map((slot) => {
                  const booked = liveBookedSlots.includes(slot);
                  const selected = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={booked}
                      onClick={() => setTimeSlot(slot)}
                      className={`py-2 px-2 text-xs font-mono-tabular rounded-lg border transition-colors ${
                        booked
                          ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                          : selected
                            ? 'bg-teal-700 text-white border-teal-700 font-semibold cursor-pointer'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-teal-600 cursor-pointer'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Patient Name *</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Age *</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={120}
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mobile *</label>
                <input
                  type="tel"
                  required
                  value={patientMobile}
                  onChange={(e) => setPatientMobile(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Symptoms / Reason for Visit</label>
              <input
                type="text"
                placeholder="e.g. Fever for 2 days, routine cardiac follow-up..."
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Proceed to Payment (₹{totalFee})
              </button>
            </div>
          </form>
        ) : null}

        {/* STEP 2: ONLINE PAYMENT */}
        {step === 'payment' && activeDoctor ? (
          <form onSubmit={handleConfirmAndPay} className="space-y-5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Doctor & Slot</span>
                <span className="font-semibold text-slate-900">
                  {activeDoctor.name} · {appointmentDate} ({timeSlot})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t(language, 'consultationFee')}</span>
                <span className="font-mono-tabular text-slate-900">₹{consultationFee}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">OP Registration Fee</span>
                <span className="font-mono-tabular text-slate-900">₹{platformFee}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total Payable</span>
                <span className="font-mono-tabular text-teal-700">₹{totalFee}</span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`p-3 rounded-xl border text-sm font-medium flex flex-col items-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'UPI'
                    ? 'border-teal-700 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="w-5 h-5" />
                <span>UPI</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('Card')}
                className={`p-3 rounded-xl border text-sm font-medium flex flex-col items-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'Card'
                    ? 'border-teal-700 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="w-5 h-5" />
                <span>Debit / Credit Card</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('NetBanking')}
                className={`p-3 rounded-xl border text-sm font-medium flex flex-col items-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'NetBanking'
                    ? 'border-teal-700 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Landmark className="w-5 h-5" />
                <span>Net Banking</span>
              </button>
            </div>

            {paymentMethod === 'UPI' ? (
              <div className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">Enter UPI ID (GPay / PhonePe / Paytm)</label>
                <input
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="name@okaxis"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            ) : null}

            {paymentMethod === 'Card' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Card Number</label>
                  <input
                    type="text"
                    required
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Expiry (MM/YY)</label>
                    <input
                      type="text"
                      required
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">CVV</label>
                    <input
                      type="password"
                      required
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {paymentMethod === 'NetBanking' ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Select Bank</label>
                <div className="relative">
                  <Building className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {['HDFC Bank', 'State Bank of India', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank'].map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep('booking')}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Processing Payment...' : `${t(language, 'confirmPay')} ₹${totalFee}`}
              </button>
            </div>
          </form>
        ) : null}

        {/* STEP 3: CONFIRMED TOKEN & RECEIPT */}
        {step === 'confirmed' && bookingResult ? (
          <div className="space-y-5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold text-emerald-900">
                  Appointment Confirmed & SMS Sent to {bookingResult.appointment.patientMobile}
                </p>
                <p className="text-emerald-800 mt-0.5">
                  Receipt {bookingResult.receipt.receiptNumber} · Transaction {bookingResult.receipt.transactionId}
                </p>
              </div>
            </div>

            {/* Generated OP Token Card */}
            <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-teal-300 font-medium">Assigned OP Token</p>
                <p className="font-mono-tabular text-4xl font-bold tracking-tight mt-1">
                  {bookingResult.appointment.tokenNumber}
                </p>
                <p className="text-sm text-slate-300 mt-2">
                  {bookingResult.appointment.doctorName} · {bookingResult.appointment.departmentName}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {bookingResult.appointment.appointmentDate} at {bookingResult.appointment.timeSlot} ·{' '}
                  {bookingResult.appointment.floorWing}
                </p>
              </div>

              <div className="bg-slate-800 rounded-xl p-4 text-center min-w-[140px]">
                <p className="text-xs text-slate-400">{t(language, 'estWaitTime')}</p>
                <p className="font-mono-tabular text-2xl font-bold text-teal-300 mt-1">
                  {bookingResult.appointment.estimatedWaitMinutes}m
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {bookingResult.appointment.patientsAhead} ahead
                </p>
              </div>
            </div>

            {/* Payment Receipt Summary */}
            <div className="border border-slate-200 rounded-xl p-4 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Number</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {bookingResult.receipt.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode</span>
                <span className="text-slate-900">
                  {bookingResult.receipt.method} ({bookingResult.receipt.methodDetail})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Paid</span>
                <span className="font-mono-tabular font-bold text-slate-900">
                  ₹{bookingResult.receipt.amount}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-xl cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t(language, 'downloadReceipt')}</span>
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewQueue(bookingResult.appointment.doctorId);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  <Ticket className="w-4 h-4" />
                  <span>View Live Queue</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
