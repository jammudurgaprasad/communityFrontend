import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GatherlyService } from '../../../core/models/service.model';
import { ServiceDiscoveryService } from '../../../core/services/service-discovery.service';
import { apiErrorMessage } from '../../../core/utils/api.utils';
import { HeaderComponent } from '../../../shared/components/header/header.component';
import { FooterComponent } from '../../../shared/components/footer/footer.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Category {
  name: string;
  slug: string;
  icon: string;
  description: string;
}

@Component({
  selector: 'app-discover-services',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, HeaderComponent, FooterComponent, IconComponent],
  templateUrl: './discover-services.component.html',
  styleUrl: './discover-services.component.css'
})
export class DiscoverServicesComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly serviceDiscovery = inject(ServiceDiscoveryService);

  searchText = '';
  isCitizenPortal = false;
  services: GatherlyService[] = [];
  isLoading = true;
  errorMessage = '';

  readonly categories: Category[] = [
    {
      name: 'NGO and Support',
      slug: 'ngo-support',
      icon: 'ngo',
      description: 'Discover NGOs, social welfare initiatives, and support services.'
    },
    {
      name: 'Health Centers',
      slug: 'health-centers',
      icon: 'health',
      description: 'Find healthcare facilities, medical assistance, and wellness services.'
    },
    {
      name: 'Learning Centers',
      slug: 'learning-centers',
      icon: 'learning',
      description: 'Explore educational institutions, learning opportunities, and skill development programs.'
    },
    {
      name: 'Community Events',
      slug: 'community-events',
      icon: 'events',
      description: 'Discover local events, volunteering opportunities, and community activities.'
    }
  ];

  ngOnInit(): void {
    this.isCitizenPortal = this.route.snapshot.data['portal'] === 'citizen';
    this.loadServices();
  }

  loadServices(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.serviceDiscovery.getServices(undefined, this.searchText.trim()).subscribe({
      next: (services) => {
        this.services = services || [];
        this.isLoading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'Unable to load services right now.');
        this.services = [];
        this.isLoading = false;
      }
    });
  }

  get filteredCategories(): Category[] {
    const q = this.searchText.trim().toLowerCase();
    if (!q) return this.categories;
    return this.categories.filter((c) =>
      c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
    );
  }

  openCategory(category: Category): void {
    const prefix = this.isCitizenPortal
      ? '/citizen/discover-services'
      : '/discover-services';
    void this.router.navigate([prefix, category.slug]);
  }
}
