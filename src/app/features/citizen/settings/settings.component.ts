import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { CitizenDataService, OrganizerApplicationDetails } from '../../../core/services/citizen-data.service';
import { OrganizationDataService } from '../../../core/services/organization-data.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Preferences {
  emailNotifications: boolean;
  eventReminders: boolean;
  profileVisibility: boolean;
}

@Component({
  selector: 'app-citizen-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, ConfirmationDialogComponent, IconComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class CitizenSettingsComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly citizenData = inject(CitizenDataService);
  private readonly organizationData = inject(OrganizationDataService);

  isAdmin = false;
  isOrganization = false;
  isUserOrganizer = false;
  accountEmail = '';
  emailNotifications = true;
  eventReminders = true;
  profileVisibility = false;
  statusMessage = '';
  isChangingPassword = false;
  isSubmittingApplication = false;
  organizerConfirmOpen = false;
  organizerApplicationOpen = false;
  organizerApplicationStatus = '';
  organizerConsent = false;
  organizerFiles: File[] = [];
  readonly organizerResponsibilities = [
    'Create and manage events hosted by the organizer.',
    'Provide accurate event titles, descriptions, dates, timings, and locations.',
    'Ensure event information is kept updated.',
    'Communicate relevant event information to participants.',
    'Review participant and volunteer information only for events hosted by the organizer and only as permitted by the platform.',
    'Follow Gatherly platform rules and event guidelines.',
    'Report cancellations or important changes to registered participants.',
    'Maintain appropriate conduct and ensure submitted event information is genuine.'
  ];
  readonly passwordForm = this.formBuilder.nonNullable.group({
    current: ['', [Validators.required]],
    next: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['', [Validators.required]]
  });

  get passwordMismatch(): boolean {
    const { next, confirm } = this.passwordForm.controls;
    return confirm.touched && !!next.value && !!confirm.value && next.value !== confirm.value;
  }

  ngOnInit(): void {
    const role = this.route.snapshot.parent?.data['role'] || this.route.snapshot.data['role'];
    this.isAdmin = role === 'admin';
    this.isOrganization = role === 'organization';
    this.isUserOrganizer = role === 'user-organizer';
    this.accountEmail = this.authService.currentEmail();

    this.loadPreferences();
    if (!this.isAdmin && !this.isOrganization && !this.isUserOrganizer) {
      this.citizenData.loadOrganizerApplication().subscribe((application) => {
        this.organizerApplicationStatus = application?.status || '';
      });
    }
  }

  startOrganizerApplication(): void { this.organizerConfirmOpen = true; }

  proceedToOrganizerApplication(): void {
    this.organizerConfirmOpen = false;
    this.organizerApplicationOpen = true;
    this.statusMessage = '';
  }

  onOrganizerFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.statusMessage = `"${file.name}" exceeds the 5 MB limit.`;
      return;
    }
    this.organizerFiles = [file];
    this.statusMessage = '';
  }

  removeOrganizerFile(index: number): void {
    this.organizerFiles = this.organizerFiles.filter((_, fileIndex) => fileIndex !== index);
  }

  submitOrganizerApplication(): void {
    if (this.isSubmittingApplication) return;
    if (!this.organizerConsent) {
      this.statusMessage = 'Please agree to the consent before submitting.';
      return;
    }
    if (!this.organizerFiles.length) {
      this.statusMessage = 'Please upload a supporting document.';
      return;
    }
    if (this.organizerFiles[0].size > 5 * 1024 * 1024) {
      this.statusMessage = 'Document must be 5 MB or smaller.';
      return;
    }
    this.isSubmittingApplication = true;
    this.statusMessage = '';
    this.citizenData.submitOrganizerApplication(this.organizerFiles, this.organizerConsent, {
      organization_name: '',
      organization_type: 'Community Organizer',
      organization_description: '',
      contact_email: this.accountEmail,
      contact_phone: '',
      website_url: ''
    }).subscribe({
      next: (application) => {
        this.isSubmittingApplication = false;
        this.organizerApplicationStatus = application.status;
        this.organizerApplicationOpen = false;
        this.organizerFiles = [];
        this.organizerConsent = false;
        this.statusMessage = 'Your organizer request was submitted for admin review.';
      },
      error: (error: unknown) => {
        this.isSubmittingApplication = false;
        this.statusMessage = apiErrorMessage(error, 'Unable to submit your organizer request.');
      }
    });
  }

  savePreferences(): void {
    const preferences: Preferences = {
      emailNotifications: this.emailNotifications,
      eventReminders: this.eventReminders,
      profileVisibility: this.profileVisibility
    };
    localStorage.setItem(this.preferencesKey(), JSON.stringify(preferences));
    this.statusMessage = 'Your notification and privacy preferences were saved on this device.';
  }

  changePassword(): void {
    if (this.isChangingPassword) return;
    this.passwordForm.markAllAsTouched();
    const { current, next, confirm } = this.passwordForm.controls;
    if (current.hasError('required')) { this.statusMessage = 'Current password is required.'; return; }
    if (next.hasError('required')) { this.statusMessage = 'New password is required.'; return; }
    if (next.hasError('minlength')) { this.statusMessage = 'New password must be at least 8 characters.'; return; }
    if (confirm.hasError('required')) { this.statusMessage = 'Please confirm your new password.'; return; }
    if (next.value !== confirm.value) { this.statusMessage = 'New password and confirm password do not match.'; return; }

    this.isChangingPassword = true;
    this.statusMessage = '';
    const request$ = this.isOrganization
      ? this.organizationData.changePassword(current.value, next.value)
      : this.authService.changePassword(current.value, next.value);

    request$.pipe(finalize(() => { this.isChangingPassword = false; })).subscribe({
      next: () => {
        this.passwordForm.reset();
        this.statusMessage = 'Password updated successfully.';
      },
      error: (error: unknown) => {
        this.statusMessage = apiErrorMessage(error, 'Unable to change password. Please check your current password and try again.');
      }
    });
  }

  logout(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }

  private preferencesKey(): string {
    return `gatherly-preferences:${this.authService.currentUserId() ?? this.accountEmail ?? 'guest'}`;
  }

  private loadPreferences(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(this.preferencesKey()) || '{}') as Partial<Preferences>;
      if (typeof saved.emailNotifications === 'boolean') this.emailNotifications = saved.emailNotifications;
      if (typeof saved.eventReminders === 'boolean') this.eventReminders = saved.eventReminders;
      if (typeof saved.profileVisibility === 'boolean') this.profileVisibility = saved.profileVisibility;
    } catch {
      this.statusMessage = 'Saved preferences could not be restored.';
    }
  }
}
