import { HttpErrorResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../constants/app.constants';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp?: string;
}

export function unwrapApiResponse<T>(source: Observable<ApiResponse<T> | T>): Observable<T> {
  return source.pipe(
    map((response) => {
      if (
        response &&
        typeof response === 'object' &&
        'success' in response &&
        'data' in response
      ) {
        return (response as ApiResponse<T>).data;
      }
      return response as T;
    })
  );
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { message?: string; error?: string } | null;
    return body?.message || body?.error || error.message || fallback;
  }
  if (error instanceof Error) return error.message || fallback;
  return fallback;
}

export function mediaUrl(path?: string | null): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  if (path.startsWith('/api/')) return path;
  return `${API_BASE_URL}/${path.replace(/^\/+/, '')}`;
}
