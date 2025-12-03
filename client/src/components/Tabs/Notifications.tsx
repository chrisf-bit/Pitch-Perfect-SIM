// ============= client/src/components/Tabs/Notifications.tsx =============

import { Notification } from '../../types';

interface NotificationsTabProps {
  notifications: Notification[];
}

export default function NotificationsTab({ notifications }: NotificationsTabProps) {
  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'success': return '✅';
      case 'warning': return '⚠️';
      case 'event': return '📢';
      default: return 'ℹ️';
    }
  };

  return (
    <div className="space-y-3">
        {notifications?.length === 0 ? (
        <div className="text-center text-white/50 py-8">No notifications yet</div>
      ) : (
        notifications?.map((notif) => (
          <div
            key={notif.id}
            className="bg-white/5 rounded-lg p-3 border-l-4"
            style={{
              borderLeftColor: 
                notif.type === 'success' ? '#10b981' :
                notif.type === 'warning' ? '#f59e0b' :
                notif.type === 'event' ? '#8b5cf6' : '#3b82f6'
            }}
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl">{getIcon(notif.type)}</span>
              <div className="flex-1">
                <div className="font-semibold">{notif.title}</div>
                <div className="text-sm text-white/70 mt-1">{notif.message}</div>
                <div className="text-xs text-white/50 mt-2">Q{notif.quarter}</div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
