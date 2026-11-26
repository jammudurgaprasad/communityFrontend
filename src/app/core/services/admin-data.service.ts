import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { AdminActivity, AdminOrganization, AdminReport, AdminUser, ReportStatus } from '../models/admin.model';
import { OrganizationRegistration } from '../models/organization-dashboard.model';
import { CitizenProfile } from '../models/dashboard.model';
import { GatherlyEvent } from '../models/event.model';
import { GatherlyService } from '../models/service.model';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';
import { AuthService, UserProfileResponse } from './auth.service';
import { ServiceDiscoveryService } from './service-discovery.service';

interface OrganizationResponse extends AdminOrganization {}
interface RegistrationResponse {
  event: GatherlyEvent;
  status: string;
  registration_date: string;
  citizen_name?: string;
  email_id?: string;
  phone_number?: string;
}
interface ReportApiResponse {
  id: number;
  subject?: string;
  status: string;
  submitted_by?: string;
  category?: string;
  created_at?: string;
  description?: string;
  resolution?: string;
  event_id?: number;
  event_title?: string;
  event_status?: string;
  image_url?: string;
}
interface ActivityApiResponse {
  id: number;
  action?: string;
  actor?: string;
  created_at?: string;
}

@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly serviceDiscovery = inject(ServiceDiscoveryService);

  getProfile(): Observable<CitizenProfile> {
    return this.authService.getProfile().pipe(
      map((profile: UserProfileResponse) => ({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        email_id: profile.email_id || '',
        phone_number: profile.phone_number || '',
        address: profile.address || '',
        profile_pic: profile.profile_pic || ''
      }))
    );
  }

  updateProfile(profile: CitizenProfile): Observable<CitizenProfile> {
    return this.authService.updateProfile(profile).pipe(
      map((updated) => ({
        first_name: updated.first_name || '',
        last_name: updated.last_name || '',
        email_id: updated.email_id || '',
        phone_number: updated.phone_number || '',
        address: updated.address || '',
        profile_pic: updated.profile_pic || ''
      }))
    );
  }

  getUsers(): Observable<AdminUser[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<UserProfileResponse[]>>(`${API_BASE_URL}/admin/users`)
    ).pipe(map((users) => (users || []).map(toAdminUser)));
  }

  updateUserStatus(id: number | string, accountStatus: 'ACTIVE' | 'SUSPENDED'): Observable<AdminUser> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<UserProfileResponse>>(
        `${API_BASE_URL}/admin/users/${id}/status`,
        { account_status: accountStatus }
      )
    ).pipe(map(toAdminUser));
  }

  deleteUser(id: number | string): Observable<void> {
    return unwrapApiResponse(
      this.http.delete<ApiResponse<void>>(`${API_BASE_URL}/admin/users/${id}`)
    );
  }

  getOrganizations(status?: string): Observable<AdminOrganization[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<OrganizationResponse[]>>(`${API_BASE_URL}/admin/organizations`, {
        params: status ? { status } : {}
      })
    ).pipe(map((organizations) => (organizations || []).map(toAdminOrganization)));
  }

  getPendingOrganizations(): Observable<AdminOrganization[]> {
    return this.getOrganizations('PENDING');
  }

  getOrganization(id: number | string): Observable<AdminOrganization> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<OrganizationResponse>>(`${API_BASE_URL}/organizations/${id}`)
    ).pipe(map(toAdminOrganization));
  }

  updateOrganizationStatus(
    id: number,
    status: 'VERIFIED' | 'UNVERIFIED',
    reason?: string
  ): Observable<AdminOrganization> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<OrganizationResponse>>(
        `${API_BASE_URL}/admin/organizations/${id}/verification`,
        { status, reason: reason || '' }
      )
    ).pipe(map(toAdminOrganization));
  }

  approveOrganization(id: number): Observable<AdminOrganization> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<OrganizationResponse>>(
        `${API_BASE_URL}/admin/organizations/${id}/approve`, {}
      )
    ).pipe(map(toAdminOrganization));
  }

  rejectOrganization(id: number, reason: string): Observable<AdminOrganization> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<OrganizationResponse>>(
        `${API_BASE_URL}/admin/organizations/${id}/reject`,
        { reason }
      )
    ).pipe(map(toAdminOrganization));
  }

  deleteOrganization(id: number): Observable<void> {
    return unwrapApiResponse(
      this.http.delete<ApiResponse<unknown>>(`${API_BASE_URL}/admin/organizations/${id}`)
    ).pipe(map(() => undefined));
  }

  getReports(): Observable<AdminReport[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<ReportApiResponse[]>>(`${API_BASE_URL}/admin/reports`)
    ).pipe(map((reports) => (reports || []).map(toAdminReport)));
  }

  updateReportStatus(id: string, status: ReportStatus): Observable<AdminReport> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<ReportApiResponse>>(`${API_BASE_URL}/reports/${id}/status`, { status })
    ).pipe(map(toAdminReport));
  }

  solveReport(id: string, resolution: string): Observable<AdminReport> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<ReportApiResponse>>(`${API_BASE_URL}/reports/${id}/solve`, { resolution })
    ).pipe(map(toAdminReport));
  }

  cancelReport(id: string): Observable<AdminReport> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<ReportApiResponse>>(`${API_BASE_URL}/reports/${id}/cancel`, {})
    ).pipe(map(toAdminReport));
  }

  getActivities(): Observable<AdminActivity[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<ActivityApiResponse[]>>(`${API_BASE_URL}/admin/activities`)
    ).pipe(map((activities) => (activities || []).map(toAdminActivity)));
  }

  getEvents(): Observable<GatherlyEvent[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<GatherlyEvent[]>>(`${API_BASE_URL}/admin/events`)
    );
  }

  getServices(): Observable<GatherlyService[]> {
    return this.serviceDiscovery.getServices();
  }

  approveEvent(id: number): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/admin/events/${id}/approve`, {})
    );
  }

  rejectEvent(id: number): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/admin/events/${id}/reject`, {})
    );
  }

  cancelEvent(id: number): Observable<GatherlyEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<GatherlyEvent>>(`${API_BASE_URL}/admin/events/${id}/cancel`, {})
    );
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
}

function toAdminUser(user: UserProfileResponse): AdminUser {
  return {
    id: String(user.id),
    first_name: user.first_name || '',
    last_name: user.last_name || '',
    email_id: user.email_id || '',
    phone_number: user.phone_number,
    role: (user.role || 'CITIZEN') as AdminUser['role'],
    account_status: (user.account_status || 'ACTIVE') as AdminUser['account_status'],
    created_at: user.created_at || ''
  };
}

function toAdminOrganization(organization: OrganizationResponse): AdminOrganization {
  return {
    ...organization,
    id: Number(organization.id),
    supporting_documents: organization.supporting_documents || []
  };
}

function toAdminReport(report: ReportApiResponse): AdminReport {
  return {
    id: String(report.id),
    subject: report.subject || 'Issue report',
    submitted_by: report.submitted_by || 'Unknown',
    category: report.category || 'General',
    status: (report.status || 'OPEN') as ReportStatus,
    created_at: report.created_at || '',
    description: report.description || '',
    resolution: report.resolution,
    event_id: report.event_id,
    event_title: report.event_title,
    event_status: report.event_status,
    image_url: report.image_url
  };
}

function toAdminActivity(activity: ActivityApiResponse): AdminActivity {
  return {
    id: String(activity.id),
    action: activity.action || '',
    actor: activity.actor || 'system',
    created_at: activity.created_at || ''
  };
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
