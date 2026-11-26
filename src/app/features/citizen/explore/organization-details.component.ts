import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrganizationSummary } from '../../../core/models/service.model';
import { AdminDataService } from '../../../core/services/admin-data.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { GoToTopComponent } from '../../../shared/components/go-to-top/go-to-top.component';

@Component({
  selector: 'app-organization-details',
  standalone: true,
  imports: [CommonModule, RouterLink, GoToTopComponent],
  templateUrl: './organization-details.component.html',
  styleUrl: './organization-details.component.css'
})
export class OrganizationDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly adminData = inject(AdminDataService);

  organization?: OrganizationSummary;
  isLoading = true;
  errorMessage = '';

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('organizationId'));
    if (!Number.isInteger(id)) {
      this.errorMessage = 'This organization could not be found.';
      this.isLoading = false;
      return;
    }

    this.adminData.getOrganization(id).subscribe({
      next: (organization) => {
        this.organization = organization;
        this.isLoading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'We could not load this organization right now.');
        this.isLoading = false;
      }
    });
  }
}
