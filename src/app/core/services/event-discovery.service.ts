import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { GatherlyEvent } from '../models/event.model';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';

@Injectable({ providedIn: 'root' })
export class EventDiscoveryService {
  private readonly http = inject(HttpClient);

  getEvents(category?: string, search?: string, pincode?: string): Observable<GatherlyEvent[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyEvent[]>>(`${API_BASE_URL}/events`, {
        params: {
          ...(category ? { category } : {}),
          ...(search ? { search } : {}),
          ...(pincode ? { pincode } : {})
        }
      })
    );
  }

  getMyEvents(): Observable<GatherlyEvent[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyEvent[]>>(`${API_BASE_URL}/events/my`)
    );
  }

  getEvent(id: number): Observable<GatherlyEvent | undefined> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/events/${id}`)
    ).pipe(
      catchError(() => of(undefined)),
      map((event) => event)
    );
  }

  createEvent(form: FormData): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/events`, form)
    );
  }

  updateEvent(id: number, request: Partial<GatherlyEvent>): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/events/${id}`, request)
    );
  }

  cancelEvent(id: number): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/events/${id}/cancel`, {})
    );
  }
}
