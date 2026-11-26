import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, filter, of } from 'rxjs';
import { DashboardNavItem } from '../../core/models/dashboard.model';
import { AuthService } from '../../core/services/auth.service';
import { DashboardHeaderComponent } from '../../shared/components/dashboard-header/dashboard-header.component';
import { SidebarComponent } from '../../shared/components/sidebar/sidebar.component';
import { GoToTopComponent } from '../../shared/components/go-to-top/go-to-top.component';

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, DashboardHeaderComponent, GoToTopComponent],
  templateUrl: './dashboard-layout.component.html',
  styleUrl: './dashboard-layout.component.css'
})
export class DashboardLayoutComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  readonly citizenNavItems: DashboardNavItem[] = [
    { label: 'Dashboard', route: '/citizen/dashboard', icon: 'dashboard' },
    { label: 'Discover Services', route: '/citizen/discover-services', icon: 'services' },
    { label: 'Discover Events', route: '/citizen/discover-events', icon: 'events' },
    { label: 'My Events', route: '/citizen/my-events', icon: 'calendar' },
    { label: 'Reports', route: '/citizen/reports', icon: 'reports' },
    { label: 'My Profile', route: '/citizen/profile', icon: 'profile' },
    { label: 'Settings', route: '/citizen/settings', icon: 'settings' }
  ];
  readonly adminNavItems: DashboardNavItem[] = [
    { label: 'Dashboard', route: '/admin/dashboard', icon: 'dashboard' },
    { label: 'User Management', route: '/admin/users', icon: 'profile' },
    { label: 'Organization Management', route: '/admin/organizations', icon: 'organization' },
    { label: 'Organization Verification', route: '/admin/organization-verification', icon: 'reports' },
    { label: 'Event Management', route: '/admin/events', icon: 'events' },
    { label: 'Service Management', route: '/admin/services', icon: 'services' },
    { label: 'Reports & Complaints', route: '/admin/reports', icon: 'reports' },
    { label: 'My Profile', route: '/admin/profile', icon: 'profile' },
    { label: 'Settings', route: '/admin/settings', icon: 'settings' }
  ];
  readonly organizationNavItems: DashboardNavItem[] = [
    { label: 'Dashboard', route: '/organization/dashboard', icon: 'dashboard' },
    { label: 'My Organization', route: '/organization/my-organization', icon: 'organization' },
    { label: 'My Services', route: '/organization/my-services', icon: 'services' },
    { label: 'My Events', route: '/organization/my-events', icon: 'events' },
    { label: 'My Profile', route: '/organization/profile', icon: 'profile' },
    { label: 'Settings', route: '/organization/settings', icon: 'settings' }
  ];
  readonly userOrganizerNavItems: DashboardNavItem[] = [
    { label: 'Dashboard', route: '/user-organizer/dashboard', icon: 'dashboard' },
    { label: 'My Organizer Profile', route: '/user-organizer/organizer-profile', icon: 'organization' },
    { label: 'Create Event', route: '/user-organizer/create-event', icon: 'events' },
    { label: 'My Events', route: '/user-organizer/my-events', icon: 'events' },
    { label: 'Reports', route: '/user-organizer/reports', icon: 'reports' },
    { label: 'My Profile', route: '/user-organizer/profile', icon: 'profile' },
    { label: 'Settings', route: '/user-organizer/settings', icon: 'settings' }
  ];

  pageTitle = 'Dashboard';
  sidebarOpen = false;
  userName = '';
  isAdmin = false;
  isOrganization = false;
  isUserOrganizer = false;

  ngOnInit(): void {
    const role = this.authService.currentRole();
    const url = this.router.url;
    this.isAdmin = role === 'admin' || (!role && url.startsWith('/admin'));
    this.isOrganization = role === 'organization' || (!role && url.startsWith('/organization'));
    this.isUserOrganizer = role === 'user-organizer' || (!role && url.startsWith('/user-organizer'));

    this.userName = this.authService.currentName() || this.defaultName();
    this.updateTitle(url);

    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      this.updateTitle((event as NavigationEnd).urlAfterRedirects);
      this.sidebarOpen = false;
    });

    this.authService.getSessionProfile().pipe(catchError(() => of(null))).subscribe((profile) => {
      if (!profile) return;
      if (profile.name) this.userName = profile.name;
    });
  }

  get navItems(): DashboardNavItem[] {
    return this.isAdmin ? this.adminNavItems : this.isOrganization ? this.organizationNavItems : this.isUserOrganizer ? this.userOrganizerNavItems : this.citizenNavItems;
  }

  get portalLabel(): string {
    return this.isAdmin ? 'Admin Portal' : this.isOrganization ? 'Organization Portal' : this.isUserOrganizer ? 'User Organizer Portal' : 'Citizen Portal';
  }

  private defaultName(): string {
    return this.isAdmin ? 'Administrator' : this.isOrganization ? 'Organization' : this.isUserOrganizer ? 'Organizer' : 'Member';
  }

  private updateTitle(url: string): void {
    const cleanUrl = url.split('?')[0];
    if (cleanUrl.includes('/participants')) {
      this.pageTitle = 'Event Participants';
      return;
    }
    if (cleanUrl.startsWith('/admin/organization-verification')) {
      this.pageTitle = 'Organization Verification';
      return;
    }
    const titles: Record<string, string> = {
      '/citizen/dashboard': 'Dashboard',
      '/citizen/discover-services': 'Discover Services',
      '/citizen/discover-events': 'Discover Events',
      '/citizen/my-events': 'My Events',
      '/citizen/reports': 'Reports',
      '/citizen/profile': 'My Profile',
      '/citizen/settings': 'Settings'
    };
    const adminTitles: Record<string, string> = {
      '/admin/dashboard': 'Dashboard',
      '/admin/users': 'User Management',
      '/admin/organizations': 'Organization Management',
      '/admin/organization-verification': 'Organization Verification',
      '/admin/events': 'Event Management',
      '/admin/services': 'Service Management',
      '/admin/reports': 'Reports & Complaints',
      '/admin/profile': 'My Profile',
      '/admin/settings': 'Settings'
    };
    const organizationTitles: Record<string, string> = {
      '/organization/dashboard': 'Dashboard',
      '/organization/my-organization': 'My Organization',
      '/organization/my-services': 'My Services',
      '/organization/my-events': 'My Events',
      '/organization/create-event': 'Create Event',
      '/organization/profile': 'My Profile',
      '/organization/settings': 'Settings'
    };
    const organizerTitles: Record<string, string> = {
      '/user-organizer/dashboard': 'Dashboard',
      '/user-organizer/organizer-profile': 'My Organizer Profile',
      '/user-organizer/my-events': 'My Events',
      '/user-organizer/create-event': 'Create Event',
      '/user-organizer/reports': 'Reports',
      '/user-organizer/profile': 'My Profile',
      '/user-organizer/settings': 'Settings'
    };
    this.pageTitle = this.isAdmin
      ? adminTitles[cleanUrl] || 'Admin Dashboard'
      : this.isOrganization
        ? organizationTitles[cleanUrl] || 'Organization Dashboard'
        : this.isUserOrganizer
          ? organizerTitles[cleanUrl] || 'User Organizer Dashboard'
          : titles[cleanUrl] || (cleanUrl.startsWith('/citizen/events/') ? 'Event Details' : 'Citizen Dashboard');
  }
}
