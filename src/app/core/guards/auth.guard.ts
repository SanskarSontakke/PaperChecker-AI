import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';

export const authGuard: CanActivateFn = () => {
    const supabase = inject(SupabaseService);
    const router = inject(Router);

    if (supabase.isAuthenticated()) {
        return true;
    }

    // Wait for loading to complete before redirecting
    if (supabase.loading()) {
        // If still loading, we need to wait - return a promise
        return new Promise((resolve) => {
            const checkAuth = setInterval(() => {
                if (!supabase.loading()) {
                    clearInterval(checkAuth);
                    if (supabase.isAuthenticated()) {
                        resolve(true);
                    } else {
                        router.navigate(['/login']);
                        resolve(false);
                    }
                }
            }, 100);
        });
    }

    router.navigate(['/login']);
    return false;
};

export const publicGuard: CanActivateFn = () => {
    const supabase = inject(SupabaseService);
    const router = inject(Router);

    if (!supabase.isAuthenticated()) {
        return true;
    }

    // If still loading, wait
    if (supabase.loading()) {
        return new Promise((resolve) => {
            const checkAuth = setInterval(() => {
                if (!supabase.loading()) {
                    clearInterval(checkAuth);
                    if (!supabase.isAuthenticated()) {
                        resolve(true);
                    } else {
                        router.navigate(['/dashboard']);
                        resolve(false);
                    }
                }
            }, 100);
        });
    }

    router.navigate(['/dashboard']);
    return false;
};
