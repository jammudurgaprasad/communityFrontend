import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RegisteredEvent, VolunteeredEvent, CitizenDataService } from '../../../core/services/citizen-data.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

type EventTab = 'REGISTERED' | 'VOLUNTEERED' | 'COMPLETED';

@Component({
  selector: 'app-citizen-my-events',
  standalone: true,
  imports: [CommonModule, IconComponent, LocalizedDatePipe],
  templateUrl: './my-events.component.html',
  styleUrl: './my-events.component.css'
})
export class CitizenMyEventsComponent implements OnInit {
  private readonly citizenData = inject(CitizenDataService);
  private readonly router = inject(Router);

  readonly tabs: { label: string; value: EventTab }[] = [
    { label: 'Registered Events', value: 'REGISTERED' },
    { label: 'Volunteered Events', value: 'VOLUNTEERED' },
    { label: 'Completed Events', value: 'COMPLETED' }
  ];
  activeTab: EventTab = 'REGISTERED';
  registrations: RegisteredEvent[] = [];
  volunteeredEvents: VolunteeredEvent[] = [];
  isLoading = true;
  errorMessage = '';
  cancellingEventId?: number;

  ngOnInit(): void {
    this.citizenData.getRegisteredEvents().subscribe({
      next: (registrations) => { this.registrations = registrations; this.isLoading = false; },
      error: () => this.isLoading = false
    });
    this.citizenData.getVolunteeredEvents().subscribe({
      next: (events) => this.volunteeredEvents = events,
      error: () => this.volunteeredEvents = []
    });
  }

  private isCompletedEvent(event: { event_status?: string; date?: string }): boolean {
    const today = new Date().toISOString().slice(0, 10);
    return event.event_status === 'COMPLETED' || (!!event.date && event.date < today);
  }

  get visibleRegisteredEvents(): RegisteredEvent[] {
    return this.registrations.filter((r) => !this.isCompletedEvent(r.event));
  }

  get visibleVolunteeredEvents(): VolunteeredEvent[] {
    return this.volunteeredEvents.filter((v) => !this.isCompletedEvent(v.event));
  }

  get visibleCompletedEvents(): Array<{ event: any; status: string; kind: 'Registered' | 'Volunteered' }> {
    const items: Array<{ event: any; status: string; kind: 'Registered' | 'Volunteered' }> = [];
    const seen = new Set<number>();
    for (const r of this.registrations) {
      if (this.isCompletedEvent(r.event) && !seen.has(r.event.id)) { seen.add(r.event.id); items.push({ event: r.event, status: r.status, kind: 'Registered' }); }
    }
    for (const v of this.volunteeredEvents) {
      if (this.isCompletedEvent(v.event) && !seen.has(v.event.id)) { seen.add(v.event.id); items.push({ event: v.event, status: v.status, kind: 'Volunteered' }); }
    }
    return items.sort((a, b) => String(b.event?.date || '').localeCompare(String(a.event?.date || '')));
  }

  cancelRegistration(eventId: number): void {
    if (this.cancellingEventId) return;
    this.cancellingEventId = eventId;
    this.errorMessage = '';
    this.citizenData.cancelRegistration(eventId).subscribe({
      next: () => {
        this.registrations = this.registrations.map((item) =>
          item.event.id === eventId ? { ...item, status: 'CANCELLED' } : item
        );
        this.cancellingEventId = undefined;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to cancel this registration.');
        this.cancellingEventId = undefined;
      }
    });
  }

  openEvent(id: number): void {
    void this.router.navigate(['/citizen/events', id]);
  }

  exploreEvents(): void {
    void this.router.navigate(['/citizen/discover-events']);
  }
}

