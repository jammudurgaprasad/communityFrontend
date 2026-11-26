import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API_BASE_URL, SESSION_KEYS, toFrontendRole } from '../constants/app.constants';
import { ApiResponse, unwrapApiResponse } from '../utils/api.utils';
import { Role } from '../models/role.model';

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface LoginResponse {
  token: string;
  id: number;
  name: string;
  email: string;
  role: Role;
  profile_pic?: string;
}

export interface CitizenRegistrationRequest {
  first_name: string;
  last_name: string;
  email_id: string;
  phone_number: string;
  password: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  profile_pic: File | null;
  role: 'CITIZEN';
}

export interface OrganizationRegistrationRequest {
  organization_name: string;
  registration_number: string;
  start_date: string;
  organization_address: string;
  state: string;
  pincode: string;
  website_url: string;
  email_id: string;
  phone_no: string;
  password: string;
  description: string;
  organization_type: string;
  profile_pic?: File | null;
  supporting_doc?: File | null;
}

export interface UserProfileResponse {
  id: number;
  first_name: string;
  last_name: string;
  email_id: string;
  phone_number: string;
  address: string;
  city?: string;
  state?: string;
  pincode?: string;
  profile_pic?: string;
  role: string;
  account_status: string;
  bio?: string;
  interests?: string;
  created_at?: string;
  updated_at?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  login(request: LoginRequest): Observable<LoginResponse> {
    return unwrapApiResponse(
      this.http.post<ApiResponse<Omit<LoginResponse, 'role'> & { role: string }>>(
        `${API_BASE_URL}/auth/login`,
        { email: request.email, password: request.password }
      )
    ).pipe(
      map((data) => ({
        ...data,
        role: toFrontendRole(data.role)
      })),
      tap((data) => this.storeSession(data))
    );
  }

  logout(): void {
    Object.values(SESSION_KEYS).forEach((key) => sessionStorage.removeItem(key));
  }

  isLoggedIn(): boolean {
    return !!sessionStorage.getItem(SESSION_KEYS.token);
  }

  currentRole(): Role | null {
    const role = sessionStorage.getItem(SESSION_KEYS.role);
    return role ? toFrontendRole(role) : null;
  }

  currentUserId(): number | null {
    const id = sessionStorage.getItem(SESSION_KEYS.userId);
    return id ? Number(id) : null;
  }

  currentName(): string {
    return sessionStorage.getItem(SESSION_KEYS.name) || '';
  }

  currentEmail(): string {
    return sessionStorage.getItem(SESSION_KEYS.email) || '';
  }

  registerCitizen(request: CitizenRegistrationRequest): Observable<{ success: boolean; message: string }> {
    const body = new FormData();
    body.append('first_name', request.first_name);
    body.append('last_name', request.last_name);
    body.append('email_id', request.email_id);
    body.append('phone_number', request.phone_number);
    body.append('password', request.password);
    body.append('address', request.address);
    body.append('city', request.city);
    body.append('state', request.state);
    body.append('pincode', request.pincode);
    body.append('role', 'CITIZEN');
    if (request.profile_pic) body.append('profile_pic', request.profile_pic);

    return this.http
      .post<ApiResponse<UserProfileResponse>>(`${API_BASE_URL}/auth/register/citizen`, body)
      .pipe(map((response) => ({ success: response.success, message: response.message })));
  }

  registerOrganization(request: OrganizationRegistrationRequest): Observable<{ success: boolean; message: string }> {
    const body = new FormData();
    Object.entries({
      organization_name: request.organization_name,
      registration_number: request.registration_number,
      start_date: request.start_date,
      organization_address: request.organization_address,
      state: request.state,
      pincode: request.pincode,
      website_url: request.website_url,
      email_id: request.email_id,
      phone_no: request.phone_no,
      password: request.password,
      description: request.description,
      organization_type: request.organization_type
    }).forEach(([key, value]) => body.append(key, value ?? ''));
    if (request.profile_pic) body.append('profile_pic', request.profile_pic);
    if (request.supporting_doc) body.append('supporting_doc', request.supporting_doc);

    return this.http
      .post<ApiResponse<unknown>>(`${API_BASE_URL}/auth/register/organization`, body)
      .pipe(map((response) => ({ success: response.success, message: response.message })));
  }

  getProfile(): Observable<UserProfileResponse> {
    return unwrapApiResponse(this.http.get<ApiResponse<UserProfileResponse>>(`${API_BASE_URL}/users/me`));
  }

  updateProfile(request: Partial<UserProfileResponse>): Observable<UserProfileResponse> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<UserProfileResponse>>(`${API_BASE_URL}/users/me`, request)
    ).pipe(
      tap((profile) => {
        if (profile.first_name || profile.last_name) {
          sessionStorage.setItem(SESSION_KEYS.name, `${profile.first_name || ''} ${profile.last_name || ''}`.trim());
        }
        if (profile.email_id) sessionStorage.setItem(SESSION_KEYS.email, profile.email_id);
        if (profile.profile_pic) sessionStorage.setItem(SESSION_KEYS.profilePic, profile.profile_pic);
      })
    );
  }

  changePassword(oldPassword: string, newPassword: string): Observable<void> {
    return unwrapApiResponse(
      this.http.put<ApiResponse<void>>(`${API_BASE_URL}/users/me/password`, {
        old_password: oldPassword,
        new_password: newPassword
      })
    );
  }

  uploadProfilePicture(file: File): Observable<UserProfileResponse> {
    const body = new FormData();
    body.append('file', file);
    return unwrapApiResponse(
      this.http.post<ApiResponse<UserProfileResponse>>(`${API_BASE_URL}/users/me/profile-pic`, body)
    ).pipe(
      tap((profile) => {
        if (profile.profile_pic) sessionStorage.setItem(SESSION_KEYS.profilePic, profile.profile_pic);
      })
    );
  }

  getSessionProfile(): Observable<{ name: string; profilePic: string }> {
    return unwrapApiResponse(
      this.http.get<ApiResponse<{ role: string; user?: UserProfileResponse; organization?: { organization_name?: string; profile_pic?: string } }>>(
        `${API_BASE_URL}/auth/me`
      )
    ).pipe(
      map((session) => {
        const name = session.organization?.organization_name
          || (session.user ? `${session.user.first_name || ''} ${session.user.last_name || ''}`.trim() : this.currentName());
        return {
          name: name || this.currentName(),
          profilePic: session.organization?.profile_pic || session.user?.profile_pic || ''
        };
      })
    );
  }

  private storeSession(data: LoginResponse): void {
    sessionStorage.setItem(SESSION_KEYS.token, data.token);
    sessionStorage.setItem(SESSION_KEYS.role, data.role);
    sessionStorage.setItem(SESSION_KEYS.userId, String(data.id));
    sessionStorage.setItem(SESSION_KEYS.email, data.email);
    sessionStorage.setItem(SESSION_KEYS.name, data.name);
    if (data.profile_pic) sessionStorage.setItem(SESSION_KEYS.profilePic, data.profile_pic);
  }
}
