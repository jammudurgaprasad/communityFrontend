import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Observable, finalize, of, switchMap } from 'rxjs';
import { CitizenProfile } from '../../../core/models/dashboard.model';
import { AdminOrganization } from '../../../core/models/admin.model';
import { AuthService } from '../../../core/services/auth.service';
import { OrganizationDataService } from '../../../core/services/organization-data.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';

@Component({
  selector: 'app-citizen-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class CitizenProfileComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly organizationData = inject(OrganizationDataService);
  private readonly route = inject(ActivatedRoute);

  readonly profileForm = this.formBuilder.nonNullable.group({
    first_name: ['', [Validators.required, Validators.maxLength(50)]],
    last_name: ['', Validators.maxLength(50)],
    email_id: ['', [Validators.required, Validators.email]],
    phone_number: ['', [Validators.required, Validators.pattern(/^[+0-9 ()-]{8,20}$/)]],
    address: ['', [Validators.required, Validators.maxLength(160)]],
    profile_pic: ['']
  });
  profilePreview = '/assets/images/logo/gatherly-mark.svg';
  isLoading = true;
  isSaving = false;
  statusMessage = '';
  errorMessage = '';
  isAdmin = false;
  isOrganization = false;
  isUserOrganizer = false;
  private organization?: AdminOrganization;
  private extraProfile: Pick<CitizenProfile, 'bio' | 'interests'> = {};
  private selectedFile?: File;

  ngOnInit(): void {
    const role = this.route.snapshot.parent?.data['role'];
    this.isAdmin = role === 'admin';
    this.isOrganization = role === 'organization';
    this.isUserOrganizer = role === 'user-organizer';
    this.loadProfile();
  }

  private loadProfile(): void {
    this.isLoading = true;
    const request: Observable<CitizenProfile> = this.isOrganization
      ? this.organizationData.getOrganization().pipe(
          switchMap((organization) => {
            this.organization = organization;
            return of(organizationToProfile(organization));
          })
        )
      : this.authService.getProfile().pipe(
          switchMap((profile) => {
            this.extraProfile = { bio: profile.bio, interests: profile.interests };
            return of({
              first_name: profile.first_name || '',
              last_name: profile.last_name || '',
              email_id: profile.email_id || '',
              phone_number: profile.phone_number || '',
              address: profile.address || '',
              profile_pic: profile.profile_pic || '',
              bio: profile.bio,
              interests: profile.interests
            });
          })
        );

    request.subscribe({
      next: (profile) => {
        this.profileForm.patchValue(profile);
        this.profilePreview = profile.profile_pic || this.profilePreview;
        this.isLoading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to load your profile.');
        this.isLoading = false;
      }
    });
  }

  onImageSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please choose an image file.';
      return;
    }
    this.errorMessage = '';
    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = () => this.profilePreview = String(reader.result);
    reader.readAsDataURL(file);
  }

  save(): void {
    this.statusMessage = '';
    this.errorMessage = '';
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    const value = this.profileForm.getRawValue();
    const update$: Observable<unknown> = this.isOrganization
      ? this.organizationData.updateOrganization({
          ...this.organization!,
          organization_name: value.first_name,
          email_id: value.email_id,
          phone_no: value.phone_number,
          organization_address: value.address
        })
      : this.authService.updateProfile({
          ...value,
          bio: this.extraProfile.bio,
          interests: this.extraProfile.interests
        });

    update$.pipe(
      switchMap(() => {
        if (!this.selectedFile) return of(null);
        return this.isOrganization
          ? this.organizationData.uploadProfilePicture(this.selectedFile)
          : this.authService.uploadProfilePicture(this.selectedFile);
      }),
      finalize(() => { this.isSaving = false; })
    ).subscribe({
      next: () => {
        this.selectedFile = undefined;
        this.statusMessage = 'Your profile was updated successfully.';
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to save your profile.');
      }
    });
  }

  cancel(): void {
    this.selectedFile = undefined;
    this.statusMessage = '';
    this.errorMessage = '';
    this.loadProfile();
  }
}

function organizationToProfile(organization: AdminOrganization): CitizenProfile {
  return {
    first_name: organization.organization_name || '',
    last_name: '',
    email_id: organization.email_id || '',
    phone_number: organization.phone_no || '',
    address: organization.organization_address || '',
    profile_pic: organization.profile_pic || ''
  };
}
