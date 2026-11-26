import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';

export interface GatherlyNotification {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);

  getMyNotifications(): Observable<GatherlyNotification[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyNotification[]>>(`${API_BASE_URL}/notifications/my`)
    );
  }

  getUnreadCount(): Observable<number> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<number>>(`${API_BASE_URL}/notifications/unread-count`)
    );
  }

  markAllAsRead(): Observable<void> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<void>>(`${API_BASE_URL}/notifications/read`, {})
    );
  }

  markAsRead(id: number): Observable<void> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<void>>(`${API_BASE_URL}/notifications/${id}/read`, {})
    );
  }
}
