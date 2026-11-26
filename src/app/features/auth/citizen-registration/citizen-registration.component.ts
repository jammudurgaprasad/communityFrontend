import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { INDIA_STATES } from '../../../core/constants/locations.constants';
import { AuthService, CitizenRegistrationRequest } from '../../../core/services/auth.service';
import { PincodeService } from '../../../core/services/pincode.service';
import { LanguageSwitcherComponent } from '../../../shared/components/language-switcher/language-switcher.component';

@Component({
  selector: 'app-citizen-registration',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, LanguageSwitcherComponent],
  templateUrl: './citizen-registration.component.html',
  styleUrl: './citizen-registration.component.css'
})
export class CitizenRegistrationComponent implements OnInit {
  readonly states = INDIA_STATES;
  registrationForm: FormGroup;
  isPasswordVisible = false;
  isLoading = false;
  profilePreview = '';
  profileFileName = '';
  statusMessage = '';
  statusType: 'success' | 'error' | '' = '';

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly pincodeService: PincodeService
  ) {
    this.registrationForm = this.formBuilder.group({
      first_name: ['', [Validators.required, Validators.minLength(2)]],
      last_name: ['', [Validators.required, Validators.minLength(2)]],
      email_id: ['', [Validators.required, Validators.email]],
      phone_number: ['', [Validators.required, this.phoneValidator.bind(this)]],
      password: ['', [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-]).{8,}$/)
      ]],
      address: ['', [Validators.required, Validators.minLength(10)]],
      city: ['', [Validators.required, Validators.minLength(2)]],
      state: ['', Validators.required],
      pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
      profile_pic: [null, Validators.required]
    });
  }

  ngOnInit(): void {
    this.registrationForm.get('pincode')?.valueChanges.subscribe((value) => {
      const pin = String(value || '').trim();
      if (/^\d{6}$/.test(pin)) {
        this.pincodeService.lookupCity(pin).subscribe((area) => {
          if (area) {
            this.registrationForm.patchValue({ city: area, state: 'Maharashtra' }, { emitEvent: false });
          }
        });
      }
    });
  }

  get f() {
    return this.registrationForm.controls;
  }

  private phoneValidator(control: AbstractControl): ValidationErrors | null {
    const raw = String(control.value || '').trim();
    if (!raw) return null;
    const digits = raw.replace(/\D/g, '');
    const phone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    if (!/^\d{10}$/.test(phone)) return { phoneInvalid: true };
    if (!/^[7-9]/.test(phone)) return { phoneStart: true };
    const seen = new Set<string>();
    for (const ch of phone) {
      if (seen.has(ch)) return { phoneUnique: true };
      seen.add(ch);
    }
    return null;
  }

  togglePasswordVisibility(): void {
    this.isPasswordVisible = !this.isPasswordVisible;
  }

  onProfileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.statusMessage = '';
    this.statusType = '';

    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.profilePreview = '';
      this.profileFileName = '';
      this.registrationForm.patchValue({ profile_pic: null });
      this.statusType = 'error';
      this.statusMessage = 'Profile picture must be a JPG, JPEG or PNG image.';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.profilePreview = '';
      this.profileFileName = '';
      this.registrationForm.patchValue({ profile_pic: null });
      this.statusType = 'error';
      this.statusMessage = 'Profile picture must be smaller than 5 MB.';
      return;
    }

    this.profileFileName = file.name;
    this.registrationForm.patchValue({ profile_pic: file });
    const reader = new FileReader();
    reader.onload = () => this.profilePreview = String(reader.result);
    reader.readAsDataURL(file);
  }

  removeProfile(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.profilePreview = '';
    this.profileFileName = '';
    this.registrationForm.patchValue({ profile_pic: null });
  }

  submit(): void {
    this.statusMessage = '';
    this.statusType = '';

    if (this.registrationForm.invalid) {
      this.registrationForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const formValue = this.registrationForm.getRawValue();
    const request: CitizenRegistrationRequest = {
      ...formValue,
      role: 'CITIZEN'
    };

    this.authService.registerCitizen(request).subscribe({
      next: (response) => {
        this.statusType = 'success';
        this.statusMessage = response.message;
        this.isLoading = false;
        void this.router.navigate(['/login']);
      },
      error: (error: Error) => {
        this.statusType = 'error';
        this.statusMessage = error.message;
        this.isLoading = false;
      }
    });
  }
}
