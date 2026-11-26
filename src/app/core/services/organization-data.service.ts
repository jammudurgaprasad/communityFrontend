import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { AdminOrganization } from '../models/admin.model';
import { GatherlyEvent } from '../models/event.model';
import { OrganizationRegistration } from '../models/organization-dashboard.model';
import { GatherlyService } from '../models/service.model';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';
import { ServiceDiscoveryService } from './service-discovery.service';

interface OrganizationApiResponse extends AdminOrganization {}

interface RegistrationResponse {
  event: GatherlyEvent;
  status: string;
  registration_date: string;
  citizen_name?: string;
  email_id?: string;
  phone_number?: string;
}

@Injectable({ providedIn: 'root' })
export class OrganizationDataService {
  private readonly http = inject(HttpClient);
  private readonly serviceDiscovery = inject(ServiceDiscoveryService);

  getOrganization(): Observable<AdminOrganization> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<OrganizationApiResponse>>(`${API_BASE_URL}/organizations/me`)
    ).pipe(map((organization) => ({
      ...organization,
      id: Number(organization.id),
      supporting_documents: organization.supporting_documents || []
    })));
  }

  updateOrganization(profile: AdminOrganization): Observable<AdminOrganization> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<OrganizationApiResponse>>(`${API_BASE_URL}/organizations/me`, {
        organization_name: profile.organization_name,
        organization_address: profile.organization_address,
        state: profile.state || '',
        pincode: profile.pincode || '',
        website_url: profile.website_url,
        phone_no: profile.phone_no,
        description: profile.description,
        organization_type: profile.organization_type
      })
    ).pipe(map((organization) => ({
      ...organization,
      id: Number(organization.id),
      supporting_documents: organization.supporting_documents || []
    })));
  }

  uploadProfilePicture(file: File): Observable<AdminOrganization> {
    const body = new FormData();
    body.append('file', file);
    return unwrapApiResponse(
      this.http.post<ApiResponse<OrganizationApiResponse>>(`${API_BASE_URL}/organizations/me/profile-pic`, body)
    ).pipe(map((organization) => ({
      ...organization,
      id: Number(organization.id),
      supporting_documents: organization.supporting_documents || []
    })));
  }

  changePassword(oldPassword: string, newPassword: string): Observable<void> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<void>>(`${API_BASE_URL}/organizations/me/password`, {
        old_password: oldPassword,
        new_password: newPassword
      })
    );
  }

  getServices(): Observable<GatherlyService[]> {
    return this.serviceDiscovery.getMyServices().pipe(
      catchError(() => of([]))
    );
  }

  getEvents(): Observable<GatherlyEvent[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyEvent[]>>(`${API_BASE_URL}/events/my`)
    );
  }

  getRegistrations(): Observable<OrganizationRegistration[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<RegistrationResponse[]>>(`${API_BASE_URL}/registrations/organization`)
    ).pipe(map((registrations) => (registrations || []).map(toOrganizationRegistration)));
  }

  getEventRegistrations(eventId: number): Observable<OrganizationRegistration[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<RegistrationResponse[]>>(
        `${API_BASE_URL}/registrations/event/${eventId}`
      )
    ).pipe(map((registrations) => (registrations || []).map(toOrganizationRegistration)));
  }

  getEventVolunteers(eventId: number): Observable<any[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<any[]>>(`${API_BASE_URL}/volunteers/event/${eventId}`)
    ).pipe(catchError(() => of([])));
  }

  cancelEvent(id: number): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/events/${id}/cancel`, {})
    );
  }

  createService(form: FormData): Observable<GatherlyService> {
    return this.serviceDiscovery.createService(form);
  }

  updateService(id: number, request: Partial<GatherlyService>): Observable<GatherlyService> {
    return this.serviceDiscovery.updateService(id, request);
  }

  deleteService(id: number): Observable<void> {
    return this.serviceDiscovery.deleteService(id);
  }
}

function toOrganizationRegistration(registration: RegistrationResponse): OrganizationRegistration {
  const status = (registration.status || 'REGISTERED').toUpperCase();
  return {
    event: registration.event,
    citizen_name: registration.citizen_name || 'Registered citizen',
    email_id: registration.email_id || '',
    phone_number: registration.phone_number,
    registration_date: registration.registration_date,
    status: status === 'ATTENDED' || status === 'COMPLETED'
      ? 'ATTENDED'
      : status === 'CANCELLED'
        ? 'CANCELLED'
        : 'REGISTERED'
  };
}
