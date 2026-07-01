import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [FormsModule],
    template: `
    <div class="login-container">
      <div class="login-card glass">
        <div class="login-header">
          <div class="logo">
            <span class="logo-icon">📝</span>
            <span class="logo-text">PaperChecker</span>
          </div>
          @if (!isSignUp) {
            <h1>Welcome back</h1>
            <p>Sign in to start grading papers with AI</p>
          } @else {
            <h1>Create Account</h1>
            <p>Sign up to get started with AI-powered grading</p>
          }
        </div>

        <div class="login-body">
          <form (ngSubmit)="handleAuth()">
            <div class="form-group">
              <label>Email</label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                placeholder="your@email.com"
                required>
            </div>

            <div class="form-group">
              <label>Password</label>
              <input
                type="password"
                [(ngModel)]="password"
                name="password"
                placeholder="••••••••"
                required>
            </div>

            @if (isSignUp) {
              <div class="form-group">
                <label>Confirm Password</label>
                <input
                  type="password"
                  [(ngModel)]="confirmPassword"
                  name="confirmPassword"
                  placeholder="••••••••"
                  required>
              </div>
            }

            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="loading">
              @if (loading) {
                <div class="spinner" style="width: 20px; height: 20px; border-width: 2px;"></div>
                <span>@if (isSignUp) { Creating... } @else { Signing in... }</span>
              } @else {
                <span>@if (isSignUp) { Create Account } @else { Sign In }</span>
              }
            </button>
          </form>

          @if (error) {
            <div class="error-message">
              {{ error }}
            </div>
          }

          @if (successMessage) {
            <div class="success-message">
              {{ successMessage }}
            </div>
          }

          <div class="auth-toggle">
            @if (!isSignUp) {
              <p>Don't have an account? <button type="button" class="link-btn" (click)="toggleSignUp()">Sign up</button></p>
            } @else {
              <p>Already have an account? <button type="button" class="link-btn" (click)="toggleSignUp()">Sign in</button></p>
            }
          </div>
        </div>

        <div class="login-footer">
          <p>By signing in, you agree to our Terms of Service and Privacy Policy</p>
        </div>
      </div>

      <div class="login-features">
        <div class="feature">
          <span class="feature-icon">🤖</span>
          <h4>AI-Powered Grading</h4>
          <p>NVIDIA 120B LLM analyzes and grades subjective answers</p>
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

    form {
      display: flex;
      flex-direction: column;
      gap: var(--space-md);
    }

    .form-group {
      display: flex;
      flex-direction: column;
      text-align: left;
    }

    .form-group label {
      font-size: var(--font-size-sm);
      font-weight: 600;
      margin-bottom: var(--space-xs);
      color: var(--color-text-secondary);
    }

    .form-group input {
      padding: var(--space-md);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-bg);
      color: var(--color-text);
      font-size: var(--font-size-base);
    }

    .form-group input:focus {
      outline: none;
      border-color: var(--color-primary);
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .btn-primary {
      width: 100%;
      padding: var(--space-md) var(--space-lg);
      background: linear-gradient(135deg, var(--color-primary), var(--color-secondary));
      color: white;
      font-weight: 600;
      border: none;
      border-radius: var(--radius-md);
      cursor: pointer;
      transition: opacity 0.3s;
    }

    .btn-primary:hover:not(:disabled) {
      opacity: 0.9;
    }

    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .auth-toggle {
      margin-top: var(--space-md);
    }

    .auth-toggle p {
      font-size: var(--font-size-sm);
      color: var(--color-text-secondary);
    }

    .link-btn {
      background: none;
      border: none;
      color: var(--color-primary);
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
      padding: 0;
      font-size: inherit;
    }

    .link-btn:hover {
      opacity: 0.8;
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

    .success-message {
      margin-top: var(--space-md);
      padding: var(--space-md);
      background: rgba(34, 197, 94, 0.1);
      border: 1px solid rgba(34, 197, 94, 0.3);
      border-radius: var(--radius-md);
      color: var(--color-success);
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

    email = '';
    password = '';
    confirmPassword = '';
    loading = false;
    error = '';
    successMessage = '';
    isSignUp = false;

    async handleAuth(): Promise<void> {
        this.loading = true;
        this.error = '';
        this.successMessage = '';

        if (!this.email || !this.password) {
            this.error = 'Please enter both email and password';
            this.loading = false;
            return;
        }

        try {
            if (this.isSignUp) {
                // Validate sign-up
                if (this.password !== this.confirmPassword) {
                    this.error = 'Passwords do not match';
                    this.loading = false;
                    return;
                }

                if (this.password.length < 6) {
                    this.error = 'Password must be at least 6 characters';
                    this.loading = false;
                    return;
                }

                await this.supabase.signUp(this.email, this.password);
                this.successMessage = '✓ Account created! Check your email for a confirmation link.';
                this.email = '';
                this.password = '';
                this.confirmPassword = '';
                this.loading = false;

                // Auto-switch to sign-in after 3 seconds
                setTimeout(() => {
                    this.isSignUp = false;
                    this.successMessage = '';
                }, 3000);
            } else {
                await this.supabase.signIn(this.email, this.password);
                this.router.navigate(['/dashboard']);
            }
        } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
            this.error = errorMsg;
            this.loading = false;
        }
    }

    toggleSignUp(): void {
        this.isSignUp = !this.isSignUp;
        this.error = '';
        this.successMessage = '';
        this.password = '';
        this.confirmPassword = '';
    }
}
