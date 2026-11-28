import { Bell } from 'lucide-react';
import type { NotificationItem } from '../../types/api';

interface NotificationsSectionProps {
  notifications: NotificationItem[] | undefined;
  unreadCount: number;
  onMarkAllRead: () => void;
}

export function NotificationsSection({ notifications, unreadCount, onMarkAllRead }: NotificationsSectionProps) {
  return (
    <section id="notifications" className="space-y-3 rounded-md border border-[#E4DDD0] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-[#6B6258]">
          <Bell className="h-4 w-4 text-[#B84A27]" />
          Notifications
        </h2>
        {unreadCount > 0 && (
          <button type="button" onClick={onMarkAllRead} className="text-xs font-semibold text-[#B84A27] hover:underline">
            Mark all read
          </button>
        )}
      </div>
      {!notifications?.length ? (
        <p className="text-xs text-[#6B6258]">You're all caught up.</p>
      ) : (
        <ul className="divide-y divide-[#EFEAE0]">
          {notifications.map((n) => (
            <li key={n.id} className="py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium text-[#181614]">{n.title}</span>
                {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-[#B84A27]" />}
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs text-[#6B6258]">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
