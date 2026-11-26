import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EventDiscoveryService } from '../../../core/services/event-discovery.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';

@Component({
  selector: 'app-organization-create-event',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './create-event.component.html',
  styleUrl: './create-event.component.css'
})
export class OrganizationCreateEventComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly eventService = inject(EventDiscoveryService);

  ngOnInit(): void {
    this.eventForm.controls.volunteer_slots.disable();
    this.eventForm.controls.volunteers_allowed.valueChanges.subscribe((allowed) => {
      if (allowed) this.eventForm.controls.volunteer_slots.enable();
      else { this.eventForm.controls.volunteer_slots.setValue(0); this.eventForm.controls.volunteer_slots.disable(); }
    });
  }

  readonly categories = ['NGO and Support', 'Health Centers', 'Learning Centers', 'Community Events', 'Environment'];
  readonly today = this.toDateInput(new Date());
  readonly maxEventDate = this.toDateInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
  readonly eventForm = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.required, Validators.maxLength(500)]],
    category: ['', Validators.required],
    date: ['', Validators.required],
    start_time: ['', Validators.required],
    end_time: ['', Validators.required],
    location: ['', Validators.required],
    pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    available_slots: [1, [Validators.required, Validators.min(1)]],
    volunteer_slots: [0, [Validators.min(0)]],
    registration_deadline: [''],
    registration_information: ['', Validators.maxLength(240)],
    volunteers_allowed: [false]
  });
  coverPreview = '/assets/images/services/community.svg';
  message = '';
  errorMessage = '';
  isSubmitting = false;
  private coverFile?: File;

  get returnPath(): string {
    return this.router.url.startsWith('/user-organizer') ? '/user-organizer/my-events' : '/organization/my-events';
  }

  private toDateInput(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  onCoverSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please choose an image file for the event cover.';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'Cover image must be 5 MB or smaller.';
      return;
    }
    this.errorMessage = '';
    this.coverFile = file;
    const reader = new FileReader();
    reader.onload = () => this.coverPreview = String(reader.result);
    reader.readAsDataURL(file);
  }

  submit(): void {
    this.message = '';
    this.errorMessage = '';
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const value = this.eventForm.getRawValue();
    if (value.date && (value.date < this.today || value.date > this.maxEventDate)) {
      this.isSubmitting = false;
      this.errorMessage = 'Event date must be between today and the next 30 days.';
      return;
    }
    if (value.registration_deadline && value.date && value.registration_deadline > value.date) {
      this.isSubmitting = false;
      this.errorMessage = 'Registration deadline cannot be after the event date.';
      return;
    }
    const volunteerSlots = Number(value.volunteer_slots || 0);
    const volunteersAllowed = value.volunteers_allowed || volunteerSlots > 0;
    const body = new FormData();
    body.append('title', value.title);
    body.append('description', value.description);
    body.append('full_description', value.description);
    body.append('category', value.category);
    body.append('date', value.date);
    body.append('start_time', value.start_time);
    body.append('end_time', value.end_time);
    body.append('location', value.location);
    body.append('pincode', value.pincode);
    body.append('available_slots', String(value.available_slots));
    body.append('volunteer_slots', String(volunteerSlots));
    if (value.registration_deadline) body.append('registration_deadline', value.registration_deadline);
    body.append('registration_information', value.registration_information || '');
    body.append('volunteers_allowed', String(volunteersAllowed));
    if (this.coverFile) body.append('image', this.coverFile);

    this.eventService.createEvent(body).subscribe({
      next: () => {
        this.isSubmitting = false;
        void this.router.navigate([this.returnPath]);
      },
      error: (error: unknown) => {
        this.isSubmitting = false;
        this.errorMessage = apiErrorMessage(error, 'Unable to create the event. Please try again.');
      }
    });
  }
}
