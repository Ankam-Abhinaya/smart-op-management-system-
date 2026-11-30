import React from 'react';
import { Bell, CheckCheck, MessageSquareText } from 'lucide-react';
import { apiFetch } from '../api';
import { t } from '../i18n';
import type { LanguageCode, NotificationItem } from '../types';

interface NotificationsViewProps {
  language: LanguageCode;
  token: string;
  notifications: NotificationItem[];
  unreadCount: number;
  onRefresh: () => void;
}

export function NotificationsView({
  language,
  token,
  notifications,
  unreadCount,
  onRefresh,
}: NotificationsViewProps) {
  const markRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' }, token);
    onRefresh();
  };

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' }, token);
    onRefresh();
  };

  const typeLabel = (type: string) => {
    const map: Record<string, string> = {
      token: 'OP Token',
      payment: 'Payment',
      confirmation: 'Booking',
      reminder: 'Reminder',
      queue: 'Queue Update',
      turn: "Doctor's Turn",
      sms: 'Account SMS',
    };
    return map[type] || 'Alert';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t(language, 'notifications')}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Token alerts, payment confirmations, queue turn calls, and SMS delivery logs.
          </p>
        </div>

        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-xl cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 text-teal-700" />
            <span>Mark All Read ({unreadCount})</span>
          </button>
        ) : null}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-600">No notifications yet.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {notifications.map((item) => {
            const unread = item.is_read === 0;
            return (
              <div
                key={item.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  unread ? 'bg-teal-50/40' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-teal-800">{typeLabel(item.type)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                    {unread ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-teal-700">Unread</span>
                      </>
                    ) : null}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-sm text-slate-600">{item.message}</p>
                  {item.sms_sent_to ? (
                    <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                      <MessageSquareText className="w-3.5 h-3.5 text-teal-700" />
                      <span>SMS dispatched to registered mobile: {item.sms_sent_to}</span>
                    </p>
                  ) : null}
                </div>

                {unread ? (
                  <button
                    type="button"
                    onClick={() => void markRead(item.id)}
                    className="px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Mark Read
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
