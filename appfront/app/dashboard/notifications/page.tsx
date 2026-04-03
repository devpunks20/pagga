'use client';

import { useState, useEffect } from 'react';
import { Bell, Check, CheckCheck, FileSignature, Share2, FileText, Filter, Trash2 } from 'lucide-react';
import { notificationsService } from '@/lib/api';
import type { Notification } from '@/types/api';
import { useRouter } from 'next/navigation';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const notifs = await notificationsService.getNotifications(100, 0);
      setNotifications(notifs);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  // Mark notification as read and navigate
  const handleNotificationClick = async (notification: Notification) => {
    try {
      if (!notification.isRead) {
        await notificationsService.markAsRead(notification.id);
        setNotifications(prev => prev.map(n =>
          n.id === notification.id ? { ...n, isRead: true } : n
        ));
      }

      // Navigate to the action URL
      if (notification.actionUrl) {
        router.push(notification.actionUrl);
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
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    } finally {
      setLoading(false);
    }
  };

  // Get icon based on notification type
  const getNotificationIcon = (notification: Notification) => {
    const iconClass = "w-6 h-6";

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
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Filter notifications
  const filteredNotifications = filter === 'unread'
    ? notifications.filter(n => !n.isRead)
    : notifications;

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">Notifications</h1>
              <p className="text-gray-400">
                {unreadCount > 0 ? (
                  <>
                    You have <span className="font-semibold text-purple-400">{unreadCount}</span> unread notification{unreadCount > 1 ? 's' : ''}
                  </>
                ) : (
                  'All caught up!'
                )}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                disabled={loading}
                className="btn-secondary flex items-center gap-2"
              >
                <CheckCheck className="w-4 h-4" />
                Mark all as read
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-xl font-medium transition-all ${
                filter === 'all'
                  ? 'bg-gradient-to-r from-purple-500 to-cyan-500 text-white'
                  : 'bg-white/5 text-gray-400 hover:bg-white/10'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-4 py-2 rounded-xl font-medium transition-all ${
                filter === 'unread'
                  ? 'bg-gradient-to-r from-purple-500 to-cyan-500 text-white'
                  : 'bg-white/5 text-gray-400 hover:bg-white/10'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center">
              <Bell className="w-12 h-12 text-purple-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications'}
            </h3>
            <p className="text-gray-400">
              {filter === 'unread'
                ? 'You\'re all caught up! Check back later for updates.'
                : 'We\'ll notify you when something happens'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map((notification) => (
              <button
                key={notification.id}
                onClick={() => handleNotificationClick(notification)}
                className={`w-full p-5 rounded-2xl border transition-all duration-300 hover:bg-white/5 text-left bg-gradient-to-br ${
                  !notification.isRead
                    ? 'border-purple-500/30 bg-purple-500/5'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br ${getNotificationColor(notification.type)}`}>
                    {getNotificationIcon(notification)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className={`font-semibold ${!notification.isRead ? 'text-white' : 'text-gray-300'}`}>
                        {notification.title}
                      </h4>
                      {!notification.isRead && (
                        <div className="w-2.5 h-2.5 bg-purple-500 rounded-full flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-gray-400 mb-3">
                      {notification.message}
                    </p>
                    <div className="flex items-center gap-3 text-sm">
                      <span className="text-gray-500">
                        {formatTimeAgo(notification.createdAt)}
                      </span>
                      {notification.actorName && (
                        <>
                          <span className="text-gray-600">•</span>
                          <span className="text-gray-500">
                            {notification.actorName}
                          </span>
                        </>
                      )}
                      {!notification.isRead && (
                        <>
                          <span className="text-gray-600">•</span>
                          <span className="text-purple-400 font-semibold">
                            New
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
    </div>
  );
}
