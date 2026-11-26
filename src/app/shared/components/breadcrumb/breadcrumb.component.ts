import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { IconComponent } from '../icon/icon.component';

interface BreadcrumbItem {
  label: string;
  url: string;
}

const ROUTE_LABELS: Record<string, string> = {
  about: 'About Gatherly',
  admin: 'Admin Portal',
  citizen: 'Citizen Portal',
  create_event: 'Create Event',
  'create-event': 'Create Event',
  dashboard: 'Dashboard',
  'discover-events': 'Discover Events',
  'discover-services': 'Discover Services',
  'event-participants': 'Event Participants',
  events: 'Events',
  'forgot-password': 'Forgot Password',
  'my-events': 'My Events',
  'my-organization': 'My Organization',
  'my-services': 'My Services',
  'organizer-profile': 'My Organizer Profile',
  organization: 'Organization Portal',
  'organization-registration': 'Register Organization',
  organizations: 'Organizations',
  'organization-verification': 'Organization Verification',
  participants: 'Event Participants',
  profile: 'My Profile',
  register: 'Register',
  reports: 'Reports & Complaints',
  services: 'Services',
  settings: 'Settings',
  users: 'User Management',
  'user-organizer': 'Organizer Portal'
};

const CATEGORY_LABELS: Record<string, string> = {
  'community-events': 'Community Events',
  'health-centers': 'Health Centers',
  'learning-centers': 'Learning Centers',
  'ngo-support': 'NGO & Support'
};

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [CommonModule, RouterLink, IconComponent],
  templateUrl: './breadcrumb.component.html',
  styleUrl: './breadcrumb.component.css'
})
export class BreadcrumbComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly routerSubscription = new Subscription();

  items: BreadcrumbItem[] = [{ label: 'Home', url: '/' }];

  ngOnInit(): void {
    this.updateItems();
    this.routerSubscription.add(
      this.router.events
        .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe(() => this.updateItems())
    );
  }

  ngOnDestroy(): void {
    this.routerSubscription.unsubscribe();
  }

  private updateItems(): void {
    const cleanUrl = this.router.url.split('?')[0].split('#')[0];
    const segments = cleanUrl
      .split('/')
      .filter(Boolean)
      .map((segment) => this.decode(segment));

    const items: BreadcrumbItem[] = [{ label: 'Home', url: '/' }];
    let currentPath = '';

    segments.forEach((segment, index) => {
      currentPath += `/${segment}`;
      const previous = segments[index - 1] ?? '';
      items.push({
        label: this.labelFor(segment, previous, segments),
        url: currentPath
      });
    });

    this.items = items;
  }

  private labelFor(segment: string, previous: string, segments: string[]): string {
    if (/^\d+$/.test(segment)) {
      if (previous === 'events') return 'Event Details';
      if (previous === 'organizations') return 'Organization Details';
      if (previous === 'services') return 'Service Details';
      if (previous === 'organization-verification') return 'Verification Details';
      return 'Details';
    }

    if (previous === 'discover-services' && CATEGORY_LABELS[segment]) {
      return CATEGORY_LABELS[segment];
    }

    if (segment === 'events' && segments[0] === 'citizen') {
      return 'Discover Events';
    }

    return ROUTE_LABELS[segment] ?? this.toTitleCase(segment);
  }

  private decode(value: string): string {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  private toTitleCase(value: string): string {
    return value
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (character) => character.toUpperCase());
  }
}
