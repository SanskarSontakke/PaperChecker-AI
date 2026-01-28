import { Injectable, signal, computed } from '@angular/core';
import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({
    providedIn: 'root'
})
export class SupabaseService {
    private supabase: SupabaseClient;

    // Signals for reactive state management
    private _session = signal<Session | null>(null);
    private _user = signal<User | null>(null);
    private _loading = signal<boolean>(true);

    // Public computed signals
    session = computed(() => this._session());
    user = computed(() => this._user());
    isAuthenticated = computed(() => !!this._session());
    loading = computed(() => this._loading());

    constructor() {
        this.supabase = createClient(
            environment.supabase.url,
            environment.supabase.anonKey,
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true,
                    lock: false as any // Fix for NavigatorLockAcquireTimeoutError
                }
            }
        );

        // Listen for auth state changes
        this.supabase.auth.onAuthStateChange((event, session) => {
            this._session.set(session);
            this._user.set(session?.user ?? null);
            this._loading.set(false);

            if (event === 'SIGNED_IN' && session?.user) {
                this.upsertTeacher(session.user);
            }
        });

        // Get initial session
        this.supabase.auth.getSession().then(({ data: { session } }) => {
            this._session.set(session);
            this._user.set(session?.user ?? null);
            this._loading.set(false);
        });
    }

    get client(): SupabaseClient {
        return this.supabase;
    }

    async signInWithGoogle(): Promise<void> {
        const { error } = await this.supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: window.location.origin
            }
        });

        if (error) {
            console.error('Error signing in with Google:', error);
            throw error;
        }
    }

    async signOut(): Promise<void> {
        const { error } = await this.supabase.auth.signOut();
        if (error) {
            console.error('Error signing out:', error);
            throw error;
        }
    }

    private async upsertTeacher(user: User): Promise<void> {
        const { error } = await this.supabase
            .from('teachers')
            .upsert({
                id: user.id,
                email: user.email,
                name: user.user_metadata?.['full_name'] ?? user.user_metadata?.['name'] ?? null,
                avatar_url: user.user_metadata?.['avatar_url'] ?? null
            }, { onConflict: 'id' });

        if (error) {
            console.error('Error upserting teacher:', error);
        }
    }
}
