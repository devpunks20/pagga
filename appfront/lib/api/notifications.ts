/**
 * Notifications API Service
 * Handles fetching and managing in-app notifications
 */

import { apiClient } from './client';
import type {
  Notification,
  NotificationSummary,
  GetNotificationsResponse,
} from '@/types/api';

/**
 * Notifications Service
 */
export class NotificationsService {
  /**
   * Get all notifications for authenticated user
   * @param limit Number of notifications to fetch (default: 50)
   * @param offset Offset for pagination (default: 0)
   * @returns List of notifications
   */
  async getNotifications(limit: number = 50, offset: number = 0): Promise<Notification[]> {
    const response = await apiClient.get<GetNotificationsResponse>(
      '/notifications',
      { limit, offset }
    );
    return response.notifications || [];
  }

  /**
   * Get unread notifications for authenticated user
   * @returns List of unread notifications
   */
  async getUnreadNotifications(): Promise<Notification[]> {
    const response = await apiClient.get<GetNotificationsResponse>('/notifications/unread');
    return response.notifications || [];
  }

  /**
   * Get notification summary (counts)
   * @returns Notification summary with counts
   */
  async getNotificationSummary(): Promise<NotificationSummary> {
    return apiClient.get<NotificationSummary>('/notifications/summary');
  }

  /**
   * Mark a notification as read
   * @param notificationId Notification ID
   */
  async markAsRead(notificationId: number): Promise<void> {
    await apiClient.put(`/notifications/${notificationId}/read`, {});
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<void> {
    await apiClient.put('/notifications/read-all', {});
  }
}

// Export singleton instance
export const notificationsService = new NotificationsService();
export default notificationsService;
