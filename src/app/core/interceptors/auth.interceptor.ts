import { HttpInterceptorFn } from '@angular/common/http';
import { SESSION_KEYS } from '../constants/app.constants';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = sessionStorage.getItem(SESSION_KEYS.token);
  if (!token || !req.url.startsWith('/api/')) {
    return next(req);
  }
  return next(
    req.clone({
      setHeaders: { Authorization: `Bearer ${token}` }
    })
  );
};
