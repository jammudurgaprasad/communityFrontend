import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { AdminOrganization } from '../../../core/models/admin.model';
import { GatherlyEvent } from '../../../core/models/event.model';
import { OrganizationRegistration } from '../../../core/models/organization-dashboard.model';
import { GatherlyService } from '../../../core/models/service.model';
import { OrganizationDataService } from '../../../core/services/organization-data.service';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

type OrganizationPageKind = 'organization' | 'services' | 'events' | 'participants';

@Component({
  selector: 'app-organization-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, ConfirmationDialogComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './organization-management.component.html',
  styleUrl: './organization-management.component.css'
})
export class OrganizationManagementComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(OrganizationDataService);
  private readonly formBuilder = inject(FormBuilder);

  kind: OrganizationPageKind = 'organization';
  organization?: AdminOrganization;
  services: GatherlyService[] = [];
  events: GatherlyEvent[] = [];
  registrations: OrganizationRegistration[] = [];
  searchText = '';
  category = '';
  status = '';
  showServiceForm = false;
  serviceToDelete?: GatherlyService;
  eventToCancel?: GatherlyEvent;
  message = '';
  errorMessage = '';
  isSubmitting = false;
  readonly serviceForm = this.formBuilder.nonNullable.group({
    service_name: ['', Validators.required],
    description: ['', [Validators.required, Validators.maxLength(240)]],
    category: ['', Validators.required],
    location: ['', Validators.required]
  });

  ngOnInit(): void {
    this.kind = (this.route.snapshot.data['kind'] || 'organization') as OrganizationPageKind;
    this.data.getOrganization().pipe(catchError(() => of(undefined))).subscribe((organization) => this.organization = organization);
    if (this.kind === 'services') this.loadServices();
    if (this.kind === 'events') this.loadEvents();
    if (this.kind === 'participants') this.data.getRegistrations().pipe(catchError(() => of([]))).subscribe((registrations) => this.registrations = registrations);
  }

  loadServices(): void {
    this.data.getServices().pipe(catchError(() => of([]))).subscribe((services) => this.services = services);
  }

  loadEvents(): void {
    this.data.getEvents().pipe(catchError(() => of([]))).subscribe((events) => this.events = events);
  }

  get filteredServices(): GatherlyService[] {
    return this.services.filter((service) => (!this.searchText || `${service.service_name} ${service.description}`.toLowerCase().includes(this.searchText.toLowerCase())) && (!this.category || service.category === this.category));
  }
  eventTab: 'active' | 'completed' = 'active';

  get filteredEvents(): GatherlyEvent[] {
    const today = new Date().toISOString().slice(0, 10);
    return this.events.filter((event) => {
      const completed = event.event_status === 'COMPLETED' || (!!event.date && event.date < today);
      const matchesTab = this.eventTab === 'completed' ? completed : !completed;
      return matchesTab
        && (!this.searchText || `${event.title} ${event.description}`.toLowerCase().includes(this.searchText.toLowerCase()))
        && (!this.category || event.category === this.category);
    });
  }
  get filteredRegistrations(): OrganizationRegistration[] {
    return this.registrations.filter((registration) => (!this.searchText || `${registration.citizen_name} ${registration.email_id}`.toLowerCase().includes(this.searchText.toLowerCase())) && (!this.status || registration.status === this.status));
  }
  get categories(): string[] { return ['NGO and Support', 'Health Centers', 'Learning Centers', 'Community Events', 'Environment']; }

  documentUrl(document: string): string {
    if (/^(https?:|\/api\/)/i.test(document)) return document;
    return this.organization ? `/api/organizations/${this.organization.id}/supporting-doc` : '#';
  }

  saveOrganization(): void {
    if (!this.organization || this.isSubmitting) return;
    this.isSubmitting = true;
    this.message = '';
    this.errorMessage = '';
    this.data.updateOrganization(this.organization).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (organization) => {
        this.organization = organization;
        this.message = 'Organization details updated successfully.';
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to update organization details.');
      }
    });
  }

  submitService(): void {
    if (this.serviceForm.invalid || this.isSubmitting) {
      this.serviceForm.markAllAsTouched();
      return;
    }
    this.isSubmitting = true;
    this.message = '';
    this.errorMessage = '';
    const value = this.serviceForm.getRawValue();
    const body = new FormData();
    body.append('service_name', value.service_name);
    body.append('description', value.description);
    body.append('full_description', value.description);
    body.append('category', value.category);
    body.append('location', value.location);
    body.append('supporting_information', '');

    this.data.createService(body).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: () => {
        this.showServiceForm = false;
        this.serviceForm.reset();
        this.message = 'Service listing published successfully.';
        this.loadServices();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to publish this service listing.');
      }
    });
  }

  askDelete(service: GatherlyService): void { this.serviceToDelete = service; }
  confirmDelete(): void {
    if (!this.serviceToDelete || this.isSubmitting) return;
    const id = this.serviceToDelete.id;
    this.isSubmitting = true;
    this.data.deleteService(id).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: () => {
        this.services = this.services.filter((service) => service.id !== id);
        this.serviceToDelete = undefined;
        this.message = 'Service listing removed successfully.';
      },
      error: (error: unknown) => {
        this.serviceToDelete = undefined;
        this.errorMessage = apiErrorMessage(error, 'Unable to remove this service listing.');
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

