import { Injectable, signal, computed } from '@angular/core';
import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

/**
 * Service to handle Supabase initialization, authentication, and client access.
 * Manages the global authentication state using Angular Signals.
 */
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
    /** Current auth session, or null if not authenticated */
    session = computed(() => this._session());
    /** Current logged-in user, or null */
    user = computed(() => this._user());
    /** Boolean indicating if a user is currently authenticated */
    isAuthenticated = computed(() => !!this._session());
    /** Loading state for the initial session check */
    loading = computed(() => this._loading());

    constructor() {
        console.log('🚀 [DEBUG] SupabaseService initialized with lock bypass!');
        this.supabase = createClient(
            environment.supabase.url,
            environment.supabase.anonKey,
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true,
                    lock: async (name, acquireTimeout, fn) => await fn()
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

    /**
     * Exposes the underlying Supabase client instance.
     * Use this for direct database queries, storage access, etc.
     */
    get client(): SupabaseClient {
        return this.supabase;
    }

    /**
     * Sign in with email and password
     */
    async signIn(email: string, password: string): Promise<void> {
        const { error } = await this.supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            console.error('Error signing in:', error);
            throw error;
        }
    }

    /**
     * Sign up with email and password
     */
    async signUp(email: string, password: string): Promise<void> {
        const { error } = await this.supabase.auth.signUp({
            email,
            password
        });

        if (error) {
            console.error('Error signing up:', error);
            throw error;
        }
    }

    /**
     * Initiates the OAuth sign-in flow with Google.
     * Redirects the user to the Google login page.
     */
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

    /**
     * Signs out the current user.
     */
    async signOut(): Promise<void> {
        const { error } = await this.supabase.auth.signOut();
        if (error) {
            console.error('Error signing out:', error);
            throw error;
        }
    }

    /**
     * Upserts the teacher record in the database upon successful login.
     * Ensures the local user data is synced with the 'teachers' table.
     * @param user The Supabase user object
     */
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
