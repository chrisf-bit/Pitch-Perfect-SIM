// client/src/components/Tabs/Notifications.tsx
// Displays game notifications and active events

import { Notification, GameEvent, EVENT_INFO } from '../../types';

interface NotificationsProps {
  notifications: Notification[];
  activeEvents?: GameEvent[];
  currentQuarter: number;
}

export default function Notifications({ notifications, activeEvents = [], currentQuarter }: NotificationsProps) {
  // Sort notifications by timestamp (newest first)
  const sortedNotifications = [...notifications].sort((a, b) => 
    (b.timestamp || 0) - (a.timestamp || 0)
  );

  // Group notifications by quarter
  const notificationsByQuarter = sortedNotifications.reduce((acc, notification) => {
    const quarter = notification.quarter;
    if (!acc[quarter]) acc[quarter] = [];
    acc[quarter].push(notification);
    return acc;
  }, {} as Record<number, Notification[]>);

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-4">
      <h2 className="text-lg font-bold mb-4 text-center">Notifications & Events</h2>

      {/* Active Events */}
      {activeEvents.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide flex items-center gap-2">
            <span className="animate-pulse">🔴</span>
            Active Events
          </h3>
          <div className="space-y-2">
            {activeEvents.filter(e => e.active).map((event, idx) => {
              const eventInfo = EVENT_INFO[event.type];
              const remainingQuarters = event.quarter + event.duration - currentQuarter;
              
              return (
                <EventCard
                  key={`${event.type}-${idx}`}
                  icon={eventInfo?.icon || '📰'}
                  title={eventInfo?.name || event.type}
                  description={eventInfo?.description || event.description || ''}
                  remainingQuarters={remainingQuarters}
                  type={event.type}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Notifications */}
      <div>
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">
          Notification History
        </h3>

        {sortedNotifications.length === 0 ? (
          <div className="text-center py-8 text-white/50">
            <span className="text-4xl mb-2 block">📭</span>
            <p>No notifications yet.</p>
            <p className="text-sm">Updates will appear here as you play.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(notificationsByQuarter)
              .sort(([a], [b]) => Number(b) - Number(a))
              .map(([quarter, quarterNotifications]) => (
                <div key={quarter}>
                  <div className="text-xs text-white/50 mb-2 sticky top-0 bg-transparent">
                    Quarter {quarter}
                  </div>
                  <div className="space-y-2">
                    {quarterNotifications.map((notification) => (
                      <NotificationCard
                        key={notification.id}
                        notification={notification}
                      />
                    ))}
                  </div>
                </div>
              ))
            }
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface EventCardProps {
  icon: string;
  title: string;
  description: string;
  remainingQuarters: number;
  type: string;
}

function EventCard({ icon, title, description, remainingQuarters, type }: EventCardProps) {
  // Determine if event is positive or negative
  const positiveEvents = ['viralTrend', 'aiTools', 'industryAward', 'referralSurge'];
  const isPositive = positiveEvents.includes(type);
  
  const borderColor = isPositive ? 'border-green-500/50' : 'border-orange-500/50';
  const bgColor = isPositive ? 'bg-green-500/10' : 'bg-orange-500/10';

  return (
    <div className={`rounded-lg border ${borderColor} ${bgColor} p-3`}>
      <div className="flex items-start gap-3">
        <span className="text-2xl">{icon}</span>
        <div className="flex-1">
          <div className="flex justify-between items-start">
            <h4 className="font-semibold text-white">{title}</h4>
            <span className="text-xs bg-white/10 px-2 py-0.5 rounded">
              {remainingQuarters > 1 
                ? `${remainingQuarters} quarters left`
                : 'This quarter only'
              }
            </span>
          </div>
          <p className="text-sm text-white/70 mt-1">{description}</p>
        </div>
      </div>
    </div>
  );
}

interface NotificationCardProps {
  notification: Notification;
}

function NotificationCard({ notification }: NotificationCardProps) {
  const typeStyles = {
    success: {
      border: 'border-green-500/30',
      bg: 'bg-green-500/10',
      icon: '✅',
    },
    warning: {
      border: 'border-yellow-500/30',
      bg: 'bg-yellow-500/10',
      icon: '⚠️',
    },
    info: {
      border: 'border-blue-500/30',
      bg: 'bg-blue-500/10',
      icon: 'ℹ️',
    },
    error: {
      border: 'border-red-500/30',
      bg: 'bg-red-500/10',
      icon: '❌',
    },
    event: {
      border: 'border-purple-500/30',
      bg: 'bg-purple-500/10',
      icon: '📰',
    },
  };

  const style = typeStyles[notification.type] || typeStyles.info;

  return (
    <div className={`rounded-lg border ${style.border} ${style.bg} p-3`}>
      <div className="flex items-start gap-2">
        <span className="text-lg">{style.icon}</span>
        <div className="flex-1">
          <h4 className="font-medium text-white text-sm">{notification.title}</h4>
          <p className="text-xs text-white/70 mt-0.5">{notification.message}</p>
        </div>
        {notification.timestamp && (
          <span className="text-xs text-white/40">
            {formatTimestamp(notification.timestamp)}
          </span>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}