'use client';

import { useState, useEffect } from 'react';
import { Bell, Check, CheckCheck, FileSignature, Share2, FileText, AlertCircle, X } from 'lucide-react';
import { notificationsService } from '@/lib/api';
import type { Notification, NotificationSummary } from '@/types/api';
import { useRouter } from 'next/navigation';

export function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [summary, setSummary] = useState<NotificationSummary>({ total: 0, unread: 0, unreadToday: 0 });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      const [notifs, summ] = await Promise.all([
        notificationsService.getUnreadNotifications(),
        notificationsService.getNotificationSummary(),
      ]);
      console.log('🔔 Fetched notifications:', notifs);
      console.log('🔔 Fetched summary:', summ);
      setNotifications(notifs);
      setSummary(summ);
    } catch (error) {
      // Silently fail - notifications are optional
      if (process.env.NODE_ENV === 'development') {
        console.warn('[Notifications] Backend unavailable, notifications disabled');
      }
    }
  };

  // Poll for notifications every 30 seconds
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  // Normalize legacy/broken actionUrls to valid Next.js routes
  const resolveActionUrl = (url: string): string => {
    if (!url) return '/dashboard';
    // Partner invitation tokens — no dedicated page, fall back to partners list
    if (url.includes('/partners/invitation/')) return '/dashboard/partners';
    // Reimbursement detail pages don't have [id] routes
    if (/\/billing\/reimbursements\/[^/]+$/.test(url)) return '/dashboard/billing/reimbursements';
    return url;
  };

  // Mark notification as read and navigate
  const handleNotificationClick = async (notification: Notification) => {
    try {
      if (!notification.isRead) {
        await notificationsService.markAsRead(notification.id);
        setNotifications(prev => prev.map(n =>
          n.id === notification.id ? { ...n, isRead: true } : n
        ));
        setSummary(prev => ({ ...prev, unread: Math.max(0, prev.unread - 1) }));
      }

      // Navigate to the action URL (normalise stale/broken paths first)
      if (notification.actionUrl) {
        setIsOpen(false);
        router.push(resolveActionUrl(notification.actionUrl));
      }
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  // Mark all as read
  const handleMarkAllAsRead = async () => {
    try {
      setLoading(true);
      await notificationsService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setSummary(prev => ({ ...prev, unread: 0 }));
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    } finally {
      setLoading(false);
    }
  };

  // Get icon based on notification type
  const getNotificationIcon = (notification: Notification) => {
    const iconClass = "w-5 h-5";

    switch (notification.iconType) {
      case 'signature':
        return <FileSignature className={iconClass} />;
      case 'share':
        return <Share2 className={iconClass} />;
      case 'check-circle':
        return <CheckCheck className={iconClass} />;
      case 'file-signature':
        return <FileSignature className={iconClass} />;
      case 'contract':
        return <FileText className={iconClass} />;
      default:
        return <Bell className={iconClass} />;
    }
  };

  // Get notification color based on type
  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'CONTRACT_SIGNED':
      case 'CONTRACT_FULLY_SIGNED':
        return 'from-green-500/20 via-emerald-500/10 to-transparent border-green-500/30';
      case 'SIGNATURE_REQUESTED':
        return 'from-yellow-500/20 via-orange-500/10 to-transparent border-yellow-500/30';
      case 'CONTRACT_SHARED':
        return 'from-purple-500/20 via-purple-500/10 to-transparent border-purple-500/30';
      default:
        return 'from-blue-500/20 via-cyan-500/10 to-transparent border-blue-500/30';
    }
  };

  // Format time ago
  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="relative z-[9999]">
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="icon-btn relative"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {summary.unread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-gradient-to-r from-red-500 to-pink-500 rounded-full flex items-center justify-center text-[10px] font-bold text-white animate-pulse">
            {summary.unread > 9 ? '9+' : summary.unread}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-[9998]"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown Menu — fixed on mobile, absolute on desktop */}
          <div className="fixed inset-x-4 top-16 sm:absolute sm:inset-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 max-h-[80vh] sm:max-h-[600px] rounded-2xl border border-white/10 bg-gradient-to-br from-gray-900 via-gray-900 to-gray-800 shadow-2xl shadow-purple-500/20 overflow-hidden animate-in fade-in slide-in-from-top-5 duration-300 z-[9999]">
          {/* Header */}
          <div className="p-4 border-b border-white/10 bg-gradient-to-r from-purple-500/10 to-cyan-500/10">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-bold text-white">Notifications</h3>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">
                {summary.unread > 0 ? (
                  <>
                    <span className="font-semibold text-purple-400">{summary.unread}</span> unread
                  </>
                ) : (
                  'All caught up! 🎉'
                )}
              </span>
              {summary.unread > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  disabled={loading}
                  className="text-purple-400 hover:text-purple-300 font-semibold transition-colors flex items-center gap-1 disabled:opacity-50"
                >
                  <CheckCheck className="w-4 h-4" />
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[500px] overflow-y-auto custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center">
                  <Bell className="w-10 h-10 text-purple-400" />
                </div>
                <p className="text-gray-400 font-medium">No new notifications</p>
                <p className="text-sm text-gray-500 mt-1">We'll notify you when something happens</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {notifications.map((notification) => (
                  <button
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={`w-full p-4 text-left transition-all duration-300 hover:bg-white/5 ${
                      !notification.isRead ? 'bg-purple-500/5' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Icon */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${getNotificationColor(notification.type)}`}>
                        {getNotificationIcon(notification)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h4 className={`font-semibold text-sm ${!notification.isRead ? 'text-white' : 'text-gray-300'}`}>
                            {notification.title}
                          </h4>
                          {!notification.isRead && (
                            <div className="w-2 h-2 bg-purple-500 rounded-full flex-shrink-0 mt-1.5" />
                          )}
                        </div>
                        <p className="text-sm text-gray-400 line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-gray-500">
                            {formatTimeAgo(notification.createdAt)}
                          </span>
                          {notification.actorName && (
                            <>
                              <span className="text-xs text-gray-600">•</span>
                              <span className="text-xs text-gray-500">
                                {notification.actorName}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="p-3 border-t border-white/10 bg-white/5">
              <button
                onClick={() => {
                  setIsOpen(false);
                  router.push('/dashboard/notifications');
                }}
                className="w-full text-center text-sm text-purple-400 hover:text-purple-300 font-semibold transition-colors"
              >
                View all notifications
              </button>
            </div>
          )}
        </div>
        </>
      )}

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(168, 85, 247, 0.4);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(168, 85, 247, 0.6);
        }
      `}</style>
    </div>
  );
}
