import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { AdminActivity, AdminOrganization, AdminUser } from '../../../core/models/admin.model';
import { GatherlyEvent } from '../../../core/models/event.model';
import { AdminDataService } from '../../../core/services/admin-data.service';
import { DashboardStatCardComponent } from '../../../shared/components/dashboard-stat-card/dashboard-stat-card.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DashboardStatCardComponent, IconComponent, LocalizedDatePipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminData = inject(AdminDataService);

  pendingOrganizations: AdminOrganization[] = [];
  organizations: AdminOrganization[] = [];
  users: AdminUser[] = [];
  events: GatherlyEvent[] = [];
  activities: AdminActivity[] = [];
  isLoading = true;
  errorMessage = '';

  ngOnInit(): void {
    forkJoin({
      pending: this.adminData.getPendingOrganizations().pipe(catchError(() => of([]))),
      organizations: this.adminData.getOrganizations().pipe(catchError(() => of([]))),
      users: this.adminData.getUsers().pipe(catchError(() => of([]))),
      events: this.adminData.getEvents().pipe(catchError(() => of([]))),
      activities: this.adminData.getActivities().pipe(catchError(() => of([])))
    }).pipe(finalize(() => { this.isLoading = false; })).subscribe({
      next: ({ pending, organizations, users, events, activities }) => {
        this.pendingOrganizations = pending;
        this.organizations = organizations;
        this.users = users;
        this.events = events;
        this.activities = activities;
      },
      error: () => {
        this.errorMessage = 'Unable to load the admin dashboard. Please try again.';
      }
    });
  }
}

