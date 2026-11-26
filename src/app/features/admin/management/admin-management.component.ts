import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, catchError, finalize, of } from 'rxjs';
import { AdminOrganization, AdminReport, AdminUser } from '../../../core/models/admin.model';
import { GatherlyEvent } from '../../../core/models/event.model';
import { GatherlyService } from '../../../core/models/service.model';
import { AdminDataService } from '../../../core/services/admin-data.service';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

type ManagementKind = 'users' | 'organizations' | 'events' | 'services' | 'reports';

@Component({
  selector: 'app-admin-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmationDialogComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './admin-management.component.html',
  styleUrl: './admin-management.component.css'
})
export class AdminManagementComponent implements OnInit {
  private readonly adminData = inject(AdminDataService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  kind: ManagementKind = 'users';
  searchText = '';
  role = '';
  status = '';
  category = '';
  users: AdminUser[] = [];
  organizations: AdminOrganization[] = [];
  events: GatherlyEvent[] = [];
  services: GatherlyService[] = [];
  reports: AdminReport[] = [];
  selectedReport?: AdminReport;
  reportTab: 'active' | 'solved' | 'rejected' = 'active';
  solveDialogOpen = false;
  solveResolution = '';
  solveTarget?: AdminReport;
  organizationToDelete?: AdminOrganization;
  page = 1;
  pageSize = 10;
  selectedEvent?: GatherlyEvent;
  eventToReject?: GatherlyEvent;
  eventTab: 'pending' | 'active' | 'completed' | 'cancelled' | 'rejected' = 'pending';
  isLoading = true;
  isSubmitting = false;
  errorMessage = '';

  ngOnInit(): void {
    this.kind = (this.route.snapshot.data['kind'] || 'users') as ManagementKind;
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.errorMessage = '';
    const request: Observable<unknown> = this.kind === 'users'
      ? this.adminData.getUsers()
      : this.kind === 'organizations'
        ? this.adminData.getOrganizations()
        : this.kind === 'events'
          ? this.adminData.getEvents()
          : this.kind === 'services'
            ? this.adminData.getServices()
            : this.adminData.getReports();

    request.pipe(finalize(() => { this.isLoading = false; })).subscribe({
      next: (data: unknown) => {
        if (this.kind === 'users') this.users = data as AdminUser[];
        if (this.kind === 'organizations') this.organizations = data as AdminOrganization[];
        if (this.kind === 'events') this.events = data as GatherlyEvent[];
        if (this.kind === 'services') this.services = data as GatherlyService[];
        if (this.kind === 'reports') this.reports = data as AdminReport[];
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to load management records.');
      }
    });
  }

  get title(): string {
    return { users: 'User Management', organizations: 'Organization Management', events: 'Event Management', services: 'Service Management', reports: 'Reports & Complaints' }[this.kind];
  }

  get subtitle(): string {
    return { users: 'Inspect accounts and manage platform access.', organizations: 'Review registered organizations and their status.', events: 'Monitor events created across Gatherly.', services: 'Review service listings submitted by organizations.', reports: 'Review and resolve reports submitted by the community.' }[this.kind];
  }

  get filteredUsers(): AdminUser[] {
    return this.users.filter((user) => this.matches(`${user.first_name} ${user.last_name} ${user.email_id}`) && (!this.role || user.role === this.role) && (!this.status || user.account_status === this.status));
  }
  get filteredOrganizations(): AdminOrganization[] {
    return this.organizations.filter((organization) => this.matches(`${organization.organization_name} ${organization.email_id} ${organization.registration_number}`) && (!this.status || organization.verification_status === this.status));
  }
  private eventBucket(event: GatherlyEvent): 'pending' | 'active' | 'completed' | 'cancelled' | 'rejected' {
    const today = new Date().toISOString().slice(0, 10);
    const status = (event.event_status || '').toUpperCase();
    if (status === 'CANCELLED') return 'cancelled';
    if (status === 'REJECTED') return 'rejected';
    if (status === 'PENDING') return 'pending';
    if (status === 'COMPLETED' || (!!event.date && event.date < today)) return 'completed';
    return 'active';
  }
  get pendingEvents(): GatherlyEvent[] { return this.events.filter((e) => this.eventBucket(e) === 'pending'); }
  get activeEvents(): GatherlyEvent[] { return this.events.filter((e) => this.eventBucket(e) === 'active'); }
  get completedEvents(): GatherlyEvent[] { return this.events.filter((e) => this.eventBucket(e) === 'completed'); }
  get cancelledEvents(): GatherlyEvent[] { return this.events.filter((e) => this.eventBucket(e) === 'cancelled'); }
  get rejectedEvents(): GatherlyEvent[] { return this.events.filter((e) => this.eventBucket(e) === 'rejected'); }
  get filteredEvents(): GatherlyEvent[] {
    return this.events
      .filter((event) => this.eventBucket(event) === this.eventTab)
      .filter((event) => this.matches(`${event.title} ${event.organization?.organization_name || ''} ${event.location}`) && (!this.category || event.category === this.category))
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }
  get filteredServices(): GatherlyService[] { return this.services.filter((service) => this.matches(`${service.service_name} ${service.organization?.organization_name || ''}`) && (!this.category || service.category === this.category)); }
  get activeReports(): AdminReport[] { return this.reports.filter((r) => r.status !== 'SOLVED' && r.status !== 'CANCELLED'); }
  get solvedReports(): AdminReport[] { return this.reports.filter((r) => r.status === 'SOLVED'); }
  get rejectedReports(): AdminReport[] { return this.reports.filter((r) => r.status === 'CANCELLED'); }
  get filteredReports(): AdminReport[] {
    const source = this.reportTab === 'solved' ? this.solvedReports : this.reportTab === 'rejected' ? this.rejectedReports : this.activeReports;
    return source.filter((report) => this.matches(`${report.subject} ${report.submitted_by} ${report.category} ${report.description || ''}`));
  }
  displayReportStatus(status: string): string { return status === 'CANCELLED' ? 'Rejected' : (status || 'OPEN').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); }
  get categories(): string[] { return ['NGO and Support', 'Health Centers', 'Learning Centers', 'Community Events']; }
  get currentCount(): number { return this.kind === 'users' ? this.filteredUsers.length : this.kind === 'organizations' ? this.filteredOrganizations.length : this.kind === 'events' ? this.filteredEvents.length : this.kind === 'services' ? this.filteredServices.length : this.filteredReports.length; }

  matches(value: string): boolean { return !this.searchText || value.toLowerCase().includes(this.searchText.toLowerCase()); }
  resetPage(): void { this.page = 1; }
  get totalPages(): number { return Math.max(1, Math.ceil(this.currentCount / this.pageSize)); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  changePage(next: number): void { if (next >= 1 && next <= this.totalPages) this.page = next; }
  paginate<T>(items: T[]): T[] { const start = (this.page - 1) * this.pageSize; return items.slice(start, start + this.pageSize); }
  get pagedUsers(): AdminUser[] { return this.paginate(this.filteredUsers); }
  get pagedOrganizations(): AdminOrganization[] { return this.paginate(this.filteredOrganizations); }
  get pagedEvents(): GatherlyEvent[] { return this.paginate(this.filteredEvents); }
  get pagedServices(): GatherlyService[] { return this.paginate(this.filteredServices); }
  get pagedReports(): AdminReport[] { return this.paginate(this.filteredReports); }
  openReport(report: AdminReport): void { this.selectedReport = report; }

  openSolveDialog(report: AdminReport): void {
    this.solveTarget = report;
    this.solveResolution = '';
    this.solveDialogOpen = true;
  }

  submitSolve(): void {
    const report = this.solveTarget;
    if (!report || this.isSubmitting || !this.solveResolution.trim()) return;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.adminData.solveReport(report.id, this.solveResolution.trim()).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (updated) => {
        this.reports = this.reports.map((item) => item.id === updated.id ? updated : item);
        this.selectedReport = updated;
        this.solveDialogOpen = false;
        this.solveTarget = undefined;
        this.solveResolution = '';
        this.reportTab = 'solved';
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to solve this report.');
      }
    });
  }

  cancelReport(report: AdminReport): void {
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.adminData.cancelReport(report.id).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (updated) => {
        this.reports = this.reports.map((item) => item.id === updated.id ? updated : item);
        if (this.selectedReport?.id === updated.id) this.selectedReport = updated;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to cancel this report.');
      }
    });
  }

  viewOrganization(id: number): void { void this.router.navigate(['/admin/organization-verification', id]); }
  reviewOrganization(id: number): void { void this.router.navigate(['/admin/organization-verification', id]); }
  deleteOrganization(organization: AdminOrganization): void {
    if (this.isSubmitting) return;
    this.organizationToDelete = organization;
  }

  confirmDeleteOrganization(): void {
    const organization = this.organizationToDelete;
    if (!organization || this.isSubmitting) return;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.adminData.deleteOrganization(organization.id).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: () => {
        this.organizations = this.organizations.filter((item) => item.id !== organization.id);
        this.organizationToDelete = undefined;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to delete this organization.');
        this.organizationToDelete = undefined;
      }
    });
  }
  askConfirmEvent(event: GatherlyEvent): void { this.selectedEvent = event; }

  confirmEvent(): void {
    if (!this.selectedEvent || this.isSubmitting) return;
    const event = this.selectedEvent;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.adminData.approveEvent(event.id).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (updated) => {
        this.events = this.events.map((item) => item.id === updated.id ? updated : item);
        this.selectedEvent = undefined;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to confirm this event.');
        this.selectedEvent = undefined;
      }
    });
  }

  askRejectEvent(event: GatherlyEvent): void { this.eventToReject = event; }
  confirmRejectEvent(): void {
    if (!this.eventToReject || this.isSubmitting) return;
    const event = this.eventToReject;
    this.isSubmitting = true;
    this.errorMessage = '';
    this.adminData.rejectEvent(event.id).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (updated) => {
        this.events = this.events.map((item) => item.id === updated.id ? updated : item);
        this.eventToReject = undefined;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to reject this event.');
        this.eventToReject = undefined;
      }
    });
  }

  eventConfirmed(event: GatherlyEvent): boolean {
    return event.event_status === 'APPROVED' || event.event_status === 'ACTIVE';
  }

  displayEventStatus(event: GatherlyEvent): string {
    const today = new Date().toISOString().slice(0, 10);
    if (event.event_status === 'CANCELLED') return 'Cancelled';
    if (event.event_status === 'COMPLETED' || (!!event.date && event.date < today)) return 'Completed';
    return (event.event_status || 'Active').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  viewEvent(event: GatherlyEvent): void { void this.router.navigate(['/events', event.id]); }
  viewEventParticipants(event: GatherlyEvent): void { void this.router.navigate(['/admin/events', event.id, 'participants']); }
  organizationStatus(status: AdminOrganization['verification_status']): string {
    return status === 'UNVERIFIED' ? 'Rejected' : status === 'PENDING' ? 'Pending' : 'Verified';
  }
}

