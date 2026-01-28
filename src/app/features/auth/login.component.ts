import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SupabaseService } from '../../core/services/supabase.service';

@Component({
    selector: 'app-login',
    standalone: true,
    template: `
    <div class="login-container">
      <div class="login-card glass">
        <div class="login-header">
          <div class="logo">
            <span class="logo-icon">📝</span>
            <span class="logo-text">PaperChecker</span>
          </div>
          <h1>Welcome back</h1>
          <p>Sign in to start grading papers with AI</p>
        </div>

        <div class="login-body">
          <button 
            class="btn btn-google"
            (click)="signInWithGoogle()"
            [disabled]="loading">
            @if (loading) {
              <div class="spinner" style="width: 20px; height: 20px; border-width: 2px;"></div>
              <span>Signing in...</span>
            } @else {
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span>Sign in with Google</span>
            }
          </button>

          @if (error) {
            <div class="error-message">
              {{ error }}
            </div>
          }
        </div>

        <div class="login-footer">
          <p>By signing in, you agree to our Terms of Service and Privacy Policy</p>
        </div>
      </div>

      <div class="login-features">
        <div class="feature">
          <span class="feature-icon">🤖</span>
          <h4>AI-Powered Grading</h4>
          <p>Let Google Gemini analyze and grade subjective answers</p>
        </div>
        <div class="feature">
          <span class="feature-icon">📊</span>
          <h4>Detailed Feedback</h4>
          <p>Get question-by-question analysis with constructive feedback</p>
        </div>
        <div class="feature">
          <span class="feature-icon">📄</span>
          <h4>PDF Reports</h4>
          <p>Generate downloadable reports for each student</p>
        </div>
      </div>
    </div>
  `,
    styles: [`
    .login-container {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--space-lg);
      gap: var(--space-2xl);
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      padding: var(--space-2xl);
      border-radius: var(--radius-2xl);
      text-align: center;
    }

    .login-header {
      margin-bottom: var(--space-xl);
    }

    .logo {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-sm);
      margin-bottom: var(--space-lg);
    }

    .logo-icon {
      font-size: 2rem;
    }

    .logo-text {
      font-size: var(--font-size-2xl);
      font-weight: 700;
      background: linear-gradient(135deg, var(--color-primary), var(--color-secondary));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .login-header h1 {
      font-size: var(--font-size-2xl);
      margin-bottom: var(--space-sm);
    }

    .login-header p {
      color: var(--color-text-secondary);
    }

    .login-body {
      margin-bottom: var(--space-xl);
    }

    .btn-google {
      width: 100%;
      padding: var(--space-md) var(--space-lg);
    }

    .error-message {
      margin-top: var(--space-md);
      padding: var(--space-md);
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: var(--radius-md);
      color: var(--color-error);
      font-size: var(--font-size-sm);
    }

    .login-footer p {
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
    }

    .login-features {
      display: flex;
      gap: var(--space-lg);
      max-width: 800px;
    }

    .feature {
      flex: 1;
      padding: var(--space-lg);
      background: var(--glass-bg);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
      text-align: center;
    }

    .feature-icon {
      font-size: 2rem;
      display: block;
      margin-bottom: var(--space-md);
    }

    .feature h4 {
      font-size: var(--font-size-base);
      margin-bottom: var(--space-xs);
    }

    .feature p {
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
    }

    @media (max-width: 768px) {
      .login-features {
        flex-direction: column;
      }
    }
  `]
})
export class LoginComponent {
    private supabase = inject(SupabaseService);
    private router = inject(Router);

    loading = false;
    error = '';

    async signInWithGoogle(): Promise<void> {
        this.loading = true;
        this.error = '';

        try {
            await this.supabase.signInWithGoogle();
        } catch (err: unknown) {
            this.error = err instanceof Error ? err.message : 'Failed to sign in. Please try again.';
            this.loading = false;
        }
    }
}
