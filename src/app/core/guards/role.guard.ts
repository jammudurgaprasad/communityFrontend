import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { dashboardRoute, SESSION_KEYS, toFrontendRole } from '../constants/app.constants';

export const roleGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const requiredRole = route.data['role'] as string | undefined;
  const token = sessionStorage.getItem(SESSION_KEYS.token);
  const activeRole = toFrontendRole(sessionStorage.getItem(SESSION_KEYS.role));

  if (!token) return router.parseUrl('/login');
  if (!requiredRole) return true;

  const expected = toFrontendRole(requiredRole);
  if (activeRole === expected) return true;
  return router.parseUrl(dashboardRoute(activeRole));
};
