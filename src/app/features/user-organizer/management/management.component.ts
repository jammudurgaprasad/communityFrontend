import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { GatherlyEvent } from '../../../core/models/event.model';
import { OrganizationRegistration } from '../../../core/models/organization-dashboard.model';
import { GatherlyService } from '../../../core/models/service.model';
import { UserOrganizerProfile } from '../../../core/models/user-organizer.model';
import { CitizenDataService } from '../../../core/services/citizen-data.service';
import { UserOrganizerDataService } from '../../../core/services/user-organizer-data.service';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

type OrganizerPageKind = 'organizer-profile' | 'services' | 'events' | 'participants';

@Component({
  selector: 'app-user-organizer-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConfirmationDialogComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './management.component.html',
  styleUrl: '../../organization/management/organization-management.component.css'
})
export class UserOrganizerManagementComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(UserOrganizerDataService);
  private readonly citizenData = inject(CitizenDataService);

  kind: OrganizerPageKind = 'organizer-profile';
  profile?: UserOrganizerProfile;
  services: GatherlyService[] = [];
  events: GatherlyEvent[] = [];
  participatedEvents: GatherlyEvent[] = [];
  registrations: OrganizationRegistration[] = [];
  searchText = '';
  category = '';
  status = '';
  eventToCancel?: GatherlyEvent;
  message = '';
  errorMessage = '';
  isSubmitting = false;
  readonly categories = ['NGO and Support', 'Health Centers', 'Learning Centers', 'Community Events', 'Environment'];
  mainTab: 'organized' | 'participated' = 'organized';
  organizedTab: 'active' | 'completed' = 'active';
  participatedTab: 'active' | 'completed' = 'active';

  ngOnInit(): void {
    this.kind = (this.route.snapshot.data['kind'] || 'organizer-profile') as OrganizerPageKind;
    this.data.getProfile().pipe(catchError(() => of(undefined))).subscribe((profile) => this.profile = profile);
    if (this.kind === 'services') this.data.getServices().pipe(catchError(() => of([]))).subscribe((services) => this.services = services);
    if (this.kind === 'events') this.loadEvents();
    if (this.kind === 'participants') this.data.getRegistrations().pipe(catchError(() => of([]))).subscribe((registrations) => this.registrations = registrations);
  }

  loadEvents(): void {
    forkJoin({
      organized: this.data.getEvents().pipe(catchError(() => of([] as GatherlyEvent[]))),
      registered: this.citizenData.getRegisteredEvents().pipe(catchError(() => of([]))),
      volunteered: this.citizenData.getVolunteeredEvents().pipe(catchError(() => of([])))
    }).subscribe(({ organized, registered, volunteered }) => {
      this.events = organized || [];
      const byId = new Map<number, GatherlyEvent>();
      [...(registered || []).map((r) => r.event), ...(volunteered || []).map((v) => v.event)]
        .filter((e): e is GatherlyEvent => !!e && !!e.id)
        .forEach((e) => byId.set(e.id, e));
      this.participatedEvents = Array.from(byId.values());
    });
  }

  get filteredServices(): GatherlyService[] {
    return this.services.filter((service) => (!this.searchText || `${service.service_name} ${service.description}`.toLowerCase().includes(this.searchText.toLowerCase())) && (!this.category || service.category === this.category));
  }

  private filterEvents(list: GatherlyEvent[], tab: 'active' | 'completed'): GatherlyEvent[] {
    const today = new Date().toISOString().slice(0, 10);
    return list.filter((event) => {
      const completed = event.event_status === 'COMPLETED' || (!!event.date && event.date < today);
      const matchesTab = tab === 'completed' ? completed : !completed;
      return matchesTab
        && (!this.searchText || `${event.title} ${event.description || ''}`.toLowerCase().includes(this.searchText.toLowerCase()))
        && (!this.category || event.category === this.category);
    });
  }

  get filteredOrganizedEvents(): GatherlyEvent[] { return this.filterEvents(this.events, this.organizedTab); }
  get filteredParticipatedEvents(): GatherlyEvent[] { return this.filterEvents(this.participatedEvents, this.participatedTab); }
  get activeMainEvents(): GatherlyEvent[] { return this.mainTab === 'organized' ? this.filteredOrganizedEvents : this.filteredParticipatedEvents; }
  get filteredRegistrations(): OrganizationRegistration[] {
    return this.registrations.filter((registration) => (!this.searchText || `${registration.citizen_name} ${registration.email_id}`.toLowerCase().includes(this.searchText.toLowerCase())) && (!this.status || registration.status === this.status));
  }

  saveProfile(): void {
    if (!this.profile || this.isSubmitting) return;
    this.isSubmitting = true;
    this.message = '';
    this.errorMessage = '';
    this.data.updateProfile(this.profile).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (profile) => {
        this.profile = profile;
        this.message = 'Organizer profile updated successfully.';
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to update your organizer profile.');
      }
    });
  }

  askCancelEvent(event: GatherlyEvent): void { this.eventToCancel = event; }
  cancelEvent(): void {
    if (!this.eventToCancel || this.isSubmitting) return;
    const id = this.eventToCancel.id;
    this.isSubmitting = true;
    this.data.cancelEvent(id).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (updated) => {
        this.events = this.events.map((event) => event.id === id ? updated : event);
        this.eventToCancel = undefined;
        this.message = 'Event cancelled. Existing registrations were preserved.';
      },
      error: (error: unknown) => {
        this.eventToCancel = undefined;
        this.errorMessage = apiErrorMessage(error, 'Unable to cancel this event.');
      }
    });
  }

  isCancelled(event: GatherlyEvent): boolean {
    return event.event_status === 'CANCELLED';
  }
}

