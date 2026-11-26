import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SESSION_KEYS } from '../constants/app.constants';

export const authGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  const token = sessionStorage.getItem(SESSION_KEYS.token);
  if (token) return true;
  return router.createUrlTree(['/login'], {
    queryParams: { redirectUrl: state.url }
  });
};
