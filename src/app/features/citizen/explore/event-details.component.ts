import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { GatherlyEvent } from '../../../core/models/event.model';
import { EventDiscoveryService } from '../../../core/services/event-discovery.service';
import { CitizenDataService } from '../../../core/services/citizen-data.service';
import { AuthService } from '../../../core/services/auth.service';
import { AdminDataService } from '../../../core/services/admin-data.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { FooterComponent } from '../../../shared/components/footer/footer.component';
import { HeaderComponent } from '../../../shared/components/header/header.component';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { GoToTopComponent } from '../../../shared/components/go-to-top/go-to-top.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

@Component({
  selector: 'app-event-details',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, HeaderComponent, FooterComponent, ConfirmationDialogComponent, GoToTopComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './event-details.component.html',
  styleUrl: './event-details.component.css'
})
export class EventDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  private readonly eventService = inject(EventDiscoveryService);
  private readonly citizenData = inject(CitizenDataService);
  private readonly authService = inject(AuthService);
  private readonly adminData = inject(AdminDataService);

  event?: GatherlyEvent;
  isLoading = true;
  errorMessage = '';
  confirmationMessage = '';
  volunteerDialogOpen = false;
  registrationDialogOpen = false;
  isRegistered = false;
  isVolunteered = false;
  isVolunteering = false;
  isCompleted = false;
  reportDialogOpen = false;
  reportDescription = '';
  reportImage?: File;
  reportImagePreview = '';
  reportSubmitting = false;
  reportError = '';
  hasReported = false;
  isCitizenPortal = false;
  approveDialogOpen = false;
  rejectDialogOpen = false;
  adminActionLoading = false;
  adminActionMessage = '';

  ngOnInit(): void {
    this.isCitizenPortal = this.route.snapshot.data['portal'] === 'citizen';
    this.route.paramMap.subscribe((params) => this.loadEvent(Number(params.get('eventId'))));
  }

  get isCancelled(): boolean {
    return this.event?.event_status === 'CANCELLED';
  }

  private isEventCompleted(event?: GatherlyEvent): boolean {
    const e = event || this.event;
    if (!e) return false;
    const today = new Date().toISOString().slice(0, 10);
    return e.event_status === 'COMPLETED' || (!!e.date && e.date < today);
  }

  get isRegistrationClosed(): boolean {
    return this.isCancelled || this.isCompleted || this.event?.registration_open === false;
  }

  get isVolunteerClosed(): boolean {
    return this.isCancelled || this.event?.volunteer_open === false;
  }

  get canReportEvent(): boolean {
    return !this.isAdmin && !this.hasReported;
  }

  get volunteersAllowed(): boolean {
    return this.event?.volunteers_allowed === true;
  }

  get isAdmin(): boolean {
    return this.authService.currentRole() === 'admin';
  }

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  loadEvent(id: number): void {
    this.event = undefined;
    this.confirmationMessage = '';
    this.isRegistered = false;
    this.isVolunteered = false;
    this.isCompleted = false;
    this.hasReported = false;
    if (!Number.isInteger(id)) {
      this.errorMessage = 'This event could not be found.';
      this.isLoading = false;
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.eventService.getEvent(id).subscribe({
      next: (event) => {
        this.event = event;
        this.isLoading = false;
        if (!event) {
          this.errorMessage = 'This event could not be found.';
          return;
        }
        this.isCompleted = this.isEventCompleted(event);

        if (this.authService.isLoggedIn()) {
          this.citizenData.getRegisteredEvents().pipe(catchError(() => of([]))).subscribe((registrations) => {
            const registration = registrations.find((item) => item.event?.id === id);
            this.isRegistered = !!registration && registration.status !== 'CANCELLED';
            this.isCompleted = this.isEventCompleted(event) || registration?.status === 'COMPLETED';
          });
          this.citizenData.getVolunteeredEvents().pipe(catchError(() => of([]))).subscribe((applications) => {
            this.isVolunteered = applications.some((item) => item.event?.id === id);
          });
        }
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'We could not load this event right now. Please try again.');
        this.isLoading = false;
      }
    });
  }

  register(): void {
    if (!this.authService.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (this.isVolunteered) {
      this.confirmationMessage = 'You are already registered as a volunteer for this event.';
      return;
    }
    if (this.isRegistrationClosed) {
      this.confirmationMessage = 'Registration is closed for this event.';
      return;
    }
    if (!this.isRegistered) this.registrationDialogOpen = true;
  }

  cancelRegistration(): void {
    if (!this.event || !this.isRegistered) return;
    this.citizenData.cancelRegistration(this.event.id).subscribe({
      next: () => {
        this.isRegistered = false;
        this.confirmationMessage = 'Your registration has been cancelled.';
      },
      error: (error: unknown) => {
        this.confirmationMessage = apiErrorMessage(error, 'Unable to cancel registration.');
      }
    });
  }

  confirmRegistration(): void {
    if (!this.event || this.isCancelled) return;
    this.citizenData.registerForEvent(this.event.id).subscribe({
      next: () => {
        this.registrationDialogOpen = false;
        this.isRegistered = true;
        this.confirmationMessage = 'You are registered for this event.';
      },
      error: (error: unknown) => {
        this.registrationDialogOpen = false;
        this.confirmationMessage = apiErrorMessage(error, 'Unable to register for this event.');
      }
    });
  }

  volunteer(): void {
    if (!this.volunteersAllowed) {
      this.confirmationMessage = 'This event is not accepting volunteers.';
      return;
    }
    if (this.isRegistered) {
      this.confirmationMessage = 'You are already registered as a participant for this event.';
      return;
    }
    if (!this.authService.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    if (this.isVolunteerClosed) {
      this.confirmationMessage = 'Volunteer slots are no longer available for this event.';
      return;
    }
    if (!this.isVolunteered) this.volunteerDialogOpen = true;
  }

  confirmVolunteer(): void {
    if (!this.event || !this.volunteersAllowed || this.isVolunteerClosed || this.isVolunteering) return;
    this.isVolunteering = true;
    this.volunteerDialogOpen = false;
    this.citizenData.volunteerForEvent(this.event.id).subscribe({
      next: () => {
        this.isVolunteering = false;
        this.isVolunteered = true;
        this.confirmationMessage = `Thank you for volunteering. Contact ${this.event?.organization.organization_name || 'the organization'} at ${this.event?.organization.email_id || this.event?.organization.phone_no || 'their listed contact'} to coordinate.`;
      },
      error: (error: unknown) => {
        this.isVolunteering = false;
        this.confirmationMessage = apiErrorMessage(error, 'Unable to submit your volunteer request.');
      }
    });
  }

  cancelVolunteer(): void {
    this.volunteerDialogOpen = false;
  }

  openReport(): void {
    if (this.isAdmin || this.hasReported) return;
    if (!this.authService.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { redirectUrl: this.router.url } });
      return;
    }
    this.reportDescription = '';
    this.reportImage = undefined;
    this.reportImagePreview = '';
    this.reportError = '';
    this.reportDialogOpen = true;
  }

  onReportImageSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      this.reportError = 'Please choose an image file smaller than 5 MB.';
      return;
    }
    this.reportError = '';
    this.reportImage = file;
    const reader = new FileReader();
    reader.onload = () => this.reportImagePreview = String(reader.result);
    reader.readAsDataURL(file);
  }

  removeReportImage(): void {
    this.reportImage = undefined;
    this.reportImagePreview = '';
  }

  submitReport(): void {
    if (!this.event || !this.reportDescription.trim() || this.reportSubmitting) {
      this.reportError = 'Please describe the issue before submitting.';
      return;
    }
    this.reportSubmitting = true;
    this.reportError = '';
    this.citizenData.submitIssueReport(this.event.id, this.reportDescription, this.reportImage, this.event.title).subscribe({
      next: () => {
        this.reportSubmitting = false;
        this.reportDialogOpen = false;
        this.hasReported = true;
        this.reportDescription = '';
        this.removeReportImage();
        this.confirmationMessage = 'Your event report has been submitted. An administrator will review it.';
      },
      error: (error: unknown) => {
        this.reportSubmitting = false;
        this.reportError = apiErrorMessage(error, 'Unable to submit your issue report.');
      }
    });
  }

  get isPendingAdminEvent(): boolean {
    return this.isAdmin && this.event?.event_status === 'PENDING';
  }

  confirmApproveEvent(): void {
    if (!this.event || this.adminActionLoading) return;
    this.adminActionLoading = true;
    this.adminActionMessage = '';
    this.adminData.approveEvent(this.event.id).subscribe({
      next: (updated) => {
        this.event = { ...this.event!, ...updated };
        this.approveDialogOpen = false;
        this.adminActionLoading = false;
        this.adminActionMessage = 'Event approved successfully.';
      },
      error: (error: unknown) => {
        this.adminActionLoading = false;
        this.approveDialogOpen = false;
        this.adminActionMessage = apiErrorMessage(error, 'Unable to approve this event.');
      }
    });
  }

  confirmRejectEvent(): void {
    if (!this.event || this.adminActionLoading) return;
    this.adminActionLoading = true;
    this.adminActionMessage = '';
    this.adminData.rejectEvent(this.event.id).subscribe({
      next: (updated) => {
        this.event = { ...this.event!, ...updated };
        this.rejectDialogOpen = false;
        this.adminActionLoading = false;
        this.adminActionMessage = 'Event rejected.';
      },
      error: (error: unknown) => {
        this.adminActionLoading = false;
        this.rejectDialogOpen = false;
        this.adminActionMessage = apiErrorMessage(error, 'Unable to reject this event.');
      }
    });
  }

  get categoryRoute(): string {
    return this.event?.category.toLowerCase().replace(/ and /g, '-').replace(/\s+/g, '-') || 'discover-services';
  }

  get portalPrefix(): string {
    return this.route.snapshot.data['portal'] === 'citizen' ? '/citizen' : '';
  }
}

