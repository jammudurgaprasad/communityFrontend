import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventDiscoveryService } from '../../../core/services/event-discovery.service';
import { GatherlyEvent } from '../../../core/models/event.model';
import { PincodeService } from '../../../core/services/pincode.service';
import { FooterComponent } from '../../../shared/components/footer/footer.component';
import { GoToTopComponent } from '../../../shared/components/go-to-top/go-to-top.component';
import { HeaderComponent } from '../../../shared/components/header/header.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PUBLIC_ASSETS } from '../public-assets';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, HeaderComponent, FooterComponent, GoToTopComponent, IconComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  events: GatherlyEvent[] = [];
  readonly heroImage = PUBLIC_ASSETS.hero;
  readonly fallbackImage = PUBLIC_ASSETS.fallback;
  private readonly pincodeService = inject(PincodeService);

  constructor(private readonly eventService: EventDiscoveryService) {}

  ngOnInit(): void {
    this.eventService.getEvents().subscribe({
      next: (events) => this.events = this.prioritizeEvents(events || []).slice(0, 3),
      error: () => this.events = []
    });
  }

  private prioritizeEvents(events: GatherlyEvent[]): GatherlyEvent[] {
    const pin = (this.pincodeService.selectedPincode || '').trim();
    return [...events].sort((a, b) => {
      const aMatch = pin && String(a.pincode || '').trim() === pin ? 1 : 0;
      const bMatch = pin && String(b.pincode || '').trim() === pin ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
  }

  useFallbackImage(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.src.endsWith(this.fallbackImage)) return;
    image.src = this.fallbackImage;
  }
}
