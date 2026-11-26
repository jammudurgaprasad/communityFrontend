import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { GatherlyEvent } from '../models/event.model';
import { OrganizationRegistration } from '../models/organization-dashboard.model';
import { GatherlyService } from '../models/service.model';
import { UserOrganizerProfile } from '../models/user-organizer.model';
import { API_BASE_URL } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';
import { AuthService, UserProfileResponse } from './auth.service';
import { EventDiscoveryService } from './event-discovery.service';
import { ServiceDiscoveryService } from './service-discovery.service';

interface RegistrationResponse {
  event: GatherlyEvent;
  status: string;
  registration_date: string;
  citizen_name?: string;
  email_id?: string;
  phone_number?: string;
}

@Injectable({ providedIn: 'root' })
export class UserOrganizerDataService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly eventDiscovery = inject(EventDiscoveryService);
  private readonly serviceDiscovery = inject(ServiceDiscoveryService);

  getProfile(): Observable<UserOrganizerProfile> {
    return this.authService.getProfile().pipe(map(toUserOrganizerProfile));
  }

  updateProfile(profile: UserOrganizerProfile): Observable<UserOrganizerProfile> {
    return this.authService.updateProfile({
      first_name: profile.first_name,
      last_name: profile.last_name,
      address: profile.address,
      phone_number: profile.phone_number,
      bio: profile.bio,
      interests: profile.interests
    }).pipe(map(toUserOrganizerProfile));
  }

  getEvents(): Observable<GatherlyEvent[]> {
    return this.eventDiscovery.getMyEvents();
  }

  getServices(): Observable<GatherlyService[]> {
    return this.serviceDiscovery.getMyServices().pipe(
      catchError(() => of([]))
    );
  }

  getRegistrations(): Observable<OrganizationRegistration[]> {
    return this.getEvents().pipe(
      switchMap((events) => {
        if (!events.length) return of([] as OrganizationRegistration[]);
        return forkJoin(
          events.map((event) =>
            this.getEventRegistrations(event.id).pipe(catchError(() => of([] as OrganizationRegistration[])))
          )
        ).pipe(map((groups) => groups.flat()));
      })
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

  createEvent(form: FormData): Observable<GatherlyEvent> {
    return this.eventDiscovery.createEvent(form);
  }

  cancelEvent(id: number): Observable<GatherlyEvent> {
    return this.eventDiscovery.cancelEvent(id);
  }

  deleteService(id: number): Observable<void> {
    return this.serviceDiscovery.deleteService(id);
  }
}

function toUserOrganizerProfile(profile: UserProfileResponse): UserOrganizerProfile {
  return {
    first_name: profile.first_name || '',
    last_name: profile.last_name || '',
    email_id: profile.email_id || '',
    phone_number: profile.phone_number || '',
    address: profile.address || '',
    profile_pic: profile.profile_pic || '',
    bio: profile.bio || '',
    interests: profile.interests || ''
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
