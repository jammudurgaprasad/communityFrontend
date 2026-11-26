import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { AdminOrganization } from '../../../core/models/admin.model';
import { AdminDataService } from '../../../core/services/admin-data.service';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

@Component({
  selector: 'app-admin-organization-verification',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ConfirmationDialogComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './organization-verification.component.html',
  styleUrl: './organization-verification.component.css'
})
export class OrganizationVerificationComponent implements OnInit {
  private readonly adminData = inject(AdminDataService);
  private readonly route = inject(ActivatedRoute);

  applications: AdminOrganization[] = [];
  selected?: AdminOrganization;
  dialogOpen = false;
  dialogAction: 'approve' | 'reject' = 'approve';
  rejectionReason = '';
  statusMessage = '';
  errorMessage = '';
  isLoading = true;
  isSubmitting = false;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.adminData.getPendingOrganizations().pipe(
      catchError(() => of([] as AdminOrganization[])),
      finalize(() => { this.isLoading = false; })
    ).subscribe((applications) => {
      this.applications = applications;
      if (Number.isInteger(id) && id > 0) {
        const found = this.applications.find((application) => application.id === id);
        if (found) {
          this.selected = found;
        } else {
          this.adminData.getOrganization(id).pipe(catchError(() => of(undefined))).subscribe((org) => {
            if (org) {
              this.selected = org;
              if (!this.applications.some((a) => a.id === org.id)) this.applications = [org, ...this.applications];
            }
          });
        }
      }
    });
  }

  select(application: AdminOrganization): void {
    this.selected = application;
    this.statusMessage = '';
    this.errorMessage = '';
  }

  documentUrl(document: string): string {
    if (/^(https?:|\/api\/)/i.test(document)) return document;
    return this.selected ? `/api/organizations/${this.selected.id}/supporting-doc` : '#';
  }

  isUserApplication(application?: AdminOrganization): boolean {
    return application?.organization_source === 'USER';
  }

  get approvalMessage(): string {
    return this.isUserApplication(this.selected)
      ? 'This will promote the applicant to a user organizer and allow them to list events.'
      : 'This will mark the organization as verified and allow it to list events and services.';
  }

  get rejectionMessage(): string {
    return this.isUserApplication(this.selected)
      ? 'This will reject the user organization and keep it out of verified listings.'
      : 'This will mark the organization as unverified and keep it out of verified listings.';
  }

  ask(action: 'approve' | 'reject'): void {
    this.dialogAction = action;
    this.dialogOpen = true;
    this.errorMessage = '';
  }

  confirm(): void {
    if (!this.selected || this.isSubmitting) return;
    const organization = this.selected;
    const action = this.dialogAction;
    const status = action === 'approve' ? 'VERIFIED' : 'UNVERIFIED';
    this.isSubmitting = true;
    this.errorMessage = '';

    this.adminData.updateOrganizationStatus(
      organization.id,
      status,
      this.rejectionReason || 'Verification requirements were not met.'
    ).pipe(finalize(() => { this.isSubmitting = false; })).subscribe({
      next: (updated) => {
        this.applications = this.applications.filter((application) => application.id !== updated.id);
        this.selected = undefined;
        this.dialogOpen = false;
        this.rejectionReason = '';
        this.statusMessage = `The organization was ${action === 'approve' ? 'approved' : 'rejected'} successfully.`;
      },
      error: (error: unknown) => {
        this.dialogOpen = false;
        this.errorMessage = apiErrorMessage(error, 'Unable to update the organization verification status.');
      }
    });
  }
}

