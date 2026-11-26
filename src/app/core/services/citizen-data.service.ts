import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { CitizenProfile, RegistrationStatus } from '../models/dashboard.model';
import { GatherlyEvent } from '../models/event.model';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';
import { AuthService, UserProfileResponse } from './auth.service';

export interface RegisteredEvent {
  event: GatherlyEvent;
  status: RegistrationStatus;
}
export interface VolunteeredEvent {
  event: GatherlyEvent;
  status: 'INTERESTED' | 'CONFIRMED';
}
export interface OrganizerApplication {
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  documents: string[];
}
export interface OrganizerApplicationDetails {
  organization_name: string;
  organization_type: string;
  organization_description: string;
  contact_email: string;
  contact_phone: string;
  website_url: string;
}
export interface IssueReport {
  eventId: number;
  description: string;
  imageName?: string;
  submittedAt: string;
}

interface RegistrationResponse {
  event: GatherlyEvent;
  status: string;
  registration_date: string;
}

interface VolunteerResponse {
  event: GatherlyEvent;
  status: string;
}

interface VerificationResponse {
  organization_name?: string;
  organization_description?: string;
  organization_type?: string;
  remarks?: string;
  verification_status: string;
}

interface ReportResponse {
  id: number;
  event_id: number;
  description: string;
  image_url?: string;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class CitizenDataService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private organizerApplication?: OrganizerApplication;

  getProfile(): Observable<CitizenProfile> {
    return this.authService.getProfile().pipe(map(toCitizenProfile));
  }

  updateProfile(profile: CitizenProfile): Observable<CitizenProfile> {
    return this.authService.updateProfile(profile).pipe(map(toCitizenProfile));
  }

  getRegisteredEvents(): Observable<RegisteredEvent[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<RegistrationResponse[]>>(`${API_BASE_URL}/registrations/my`)
    ).pipe(
      map((registrations) =>
        (registrations || []).map((registration) => ({
          event: registration.event,
          status: registration.event?.event_status === 'CANCELLED'
            ? 'CANCELLED'
            : normalizeRegistrationStatus(registration.status)
        }))
      )
    );
  }

  registerForEvent(eventId: number): Observable<RegisteredEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<RegistrationResponse>>(`${API_BASE_URL}/registrations/${eventId}`, {})
    ).pipe(
      map((registration) => ({
        event: registration.event,
        status: normalizeRegistrationStatus(registration.status)
      }))
    );
  }

  cancelRegistration(eventId: number): Observable<void> {
    return unwrapApiResponse(
      this.http.delete<ApiResponse<void>>(`${API_BASE_URL}/registrations/${eventId}`)
    );
  }

  getVolunteeredEvents(): Observable<VolunteeredEvent[]> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<VolunteerResponse[]>>(`${API_BASE_URL}/volunteers/my`)
    ).pipe(
      map((applications) =>
        (applications || [])
          .filter((application) => !!application.event)
          .map((application) => ({
            event: application.event,
            status: normalizeVolunteerStatus(application.status)
          }))
      )
    );
  }

  volunteerForEvent(eventId: number, message = ''): Observable<VolunteeredEvent> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<VolunteerResponse>>(`${API_BASE_URL}/volunteers`, {
        event_id: eventId,
        message
      })
    ).pipe(
      map((application) => ({
        event: application.event,
        status: normalizeVolunteerStatus(application.status)
      }))
    );
  }

  loadOrganizerApplication(): Observable<OrganizerApplication | undefined> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<VerificationResponse | null>>(`${API_BASE_URL}/organizer-verifications/me`)
    ).pipe(
      map((application) =>
        application && typeof application === 'object' && 'verification_status' in application
          ? toOrganizerApplication(application)
          : undefined
      ),
      catchError(() => of(undefined)),
      tap((application) => { this.organizerApplication = application; })
    );
  }

  getOrganizerApplication(): OrganizerApplication | undefined {
    return this.organizerApplication;
  }

  submitOrganizerApplication(
    documents: File[],
    consent: boolean,
    details: OrganizerApplicationDetails
  ): Observable<OrganizerApplication> {
    const body = new FormData();
    body.append('organization_name', details.organization_name.trim());
    body.append('organization_description', details.organization_description.trim());
    body.append('organization_type', details.organization_type.trim());
    body.append('contact_email', details.contact_email.trim() || this.authService.currentEmail());
    body.append('contact_phone', details.contact_phone.trim());
    body.append('website_url', details.website_url.trim());
    body.append('consent', String(consent));
    documents.forEach((file) => body.append('documents', file, file.name));
    return unwrapApiResponse(
      this.http.post<ApiResponse<VerificationResponse>>(`${API_BASE_URL}/organizer-verifications`, body)
    ).pipe(
      map((application) => toOrganizerApplication(application)),
      tap((application) => { this.organizerApplication = application; })
    );
  }

  submitIssueReport(eventId: number, description: string, image?: File | string, eventTitle?: string): Observable<IssueReport> {
    const body = new FormData();
    body.append('description', description);
    body.append('subject', eventTitle ? `Issue report: ${eventTitle}` : 'Event issue report');
    body.append('category', 'Event');
    body.append('event_id', String(eventId));
    if (image instanceof File) body.append('image', image);

    return unwrapApiResponse(
      this.http.post<ApiResponse<ReportResponse>>(`${API_BASE_URL}/reports`, body)
    ).pipe(
      map((report) => ({
        eventId,
        description,
        imageName: typeof image === 'string' ? image : report.image_url,
        submittedAt: report.created_at
      }))
    );
  }
}

function toCitizenProfile(profile: UserProfileResponse): CitizenProfile {
  return {
    first_name: profile.first_name || '',
    last_name: profile.last_name || '',
    email_id: profile.email_id || '',
    phone_number: profile.phone_number || '',
    address: profile.address || '',
    state: profile.state || '',
    pincode: profile.pincode || '',
    profile_pic: profile.profile_pic || ''
  };
}

function normalizeRegistrationStatus(status?: string): RegistrationStatus {
  const value = (status || '').toUpperCase();
  if (value === 'COMPLETED' || value === 'ATTENDED') return 'COMPLETED';
  if (value === 'CANCELLED') return 'CANCELLED';
  return 'REGISTERED';
}

function normalizeVolunteerStatus(status?: string): 'INTERESTED' | 'CONFIRMED' {
  const value = (status || '').toUpperCase();
  return value === 'CONFIRMED' || value === 'APPROVED' ? 'CONFIRMED' : 'INTERESTED';
}

function toOrganizerApplication(application: VerificationResponse): OrganizerApplication {
  const value = (application.verification_status || 'PENDING').toUpperCase();
  return {
    status: value === 'APPROVED' ? 'APPROVED' : value === 'REJECTED' ? 'REJECTED' : 'PENDING',
    documents: application.remarks ? [application.remarks] : []
  };
}
