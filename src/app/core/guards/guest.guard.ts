import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { dashboardRoute, SESSION_KEYS, toFrontendRole } from '../constants/app.constants';

export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  const token = sessionStorage.getItem(SESSION_KEYS.token);
  if (!token) return true;
  const role = toFrontendRole(sessionStorage.getItem(SESSION_KEYS.role));
  return router.parseUrl(dashboardRoute(role));
};
