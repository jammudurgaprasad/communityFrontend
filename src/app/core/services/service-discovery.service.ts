import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { GatherlyService } from '../models/service.model';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';

@Injectable({ providedIn: 'root' })
export class ServiceDiscoveryService {
  private readonly http = inject(HttpClient);

  getServices(category?: string, search?: string): Observable<GatherlyService[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyService[]>>(`${API_BASE_URL}/services`, {
        params: {
          ...(category ? { category } : {}),
          ...(search ? { search } : {})
        }
      })
    );
  }

  getMyServices(): Observable<GatherlyService[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyService[]>>(`${API_BASE_URL}/services/my`)
    );
  }

  getService(id: number): Observable<GatherlyService | undefined> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyService>>(`${API_BASE_URL}/services/${id}`)
    ).pipe(
      catchError(() => of(undefined)),
      map((service) => service)
    );
  }

  createService(form: FormData): Observable<GatherlyService> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyService>>(`${API_BASE_URL}/services`, form)
    );
  }

  updateService(id: number, request: Partial<GatherlyService>): Observable<GatherlyService> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<GatherlyService>>(`${API_BASE_URL}/services/${id}`, request)
    );
  }

  deleteService(id: number): Observable<void> {
    return unwrapApiResponse(
      this.http.delete<ApiResponse<void>>(`${API_BASE_URL}/services/${id}`)
    );
  }
}
