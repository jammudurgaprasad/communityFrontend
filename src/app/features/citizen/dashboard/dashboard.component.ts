import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { CitizenDataService } from '../../../core/services/citizen-data.service';
import { EventDiscoveryService } from '../../../core/services/event-discovery.service';
import { AuthService } from '../../../core/services/auth.service';
import { GatherlyEvent } from '../../../core/models/event.model';
import { DashboardStatCardComponent } from '../../../shared/components/dashboard-stat-card/dashboard-stat-card.component';
import { EventCardComponent } from '../../../shared/components/event-card/event-card.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-citizen-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DashboardStatCardComponent, EventCardComponent, IconComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class CitizenDashboardComponent implements OnInit {
  private readonly citizenData = inject(CitizenDataService);
  private readonly eventService = inject(EventDiscoveryService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  citizenName = 'Member';
  upcomingEvents: GatherlyEvent[] = [];
  recommendedEvents: GatherlyEvent[] = [];
  recentlyAddedEvents: GatherlyEvent[] = [];
  registeredCount = 0;
  completedCount = 0;
  isLoading = true;

  ngOnInit(): void {
    this.citizenName = this.authService.currentName() || 'Member';
    forkJoin({
      profile: this.citizenData.getProfile().pipe(catchError(() => of(null))),
      registrations: this.citizenData.getRegisteredEvents().pipe(catchError(() => of([]))),
      events: this.eventService.getEvents().pipe(catchError(() => of([])))
    }).pipe(finalize(() => { this.isLoading = false; })).subscribe({
      next: ({ profile, registrations, events }) => {
        if (profile?.first_name) this.citizenName = profile.first_name;
        this.registeredCount = registrations.length;
        this.completedCount = registrations.filter((item) => item.status === 'COMPLETED').length;
        this.upcomingEvents = registrations
          .filter((item) => item.status === 'REGISTERED' && item.event?.event_status !== 'CANCELLED')
          .map((item) => item.event);

        const registeredIds = new Set(registrations.map((item) => item.event?.id).filter((id): id is number => !!id));
        this.recommendedEvents = events
          .filter((event) => !registeredIds.has(event.id) && event.event_status !== 'CANCELLED')
          .slice(0, 3);
        this.recentlyAddedEvents = events
          .filter((event) => event.event_status !== 'CANCELLED')
          .slice(-3)
          .reverse();
      }
    });
  }

  openEvent(event: GatherlyEvent): void {
    void this.router.navigate(['/citizen/events', event.id]);
  }
}
