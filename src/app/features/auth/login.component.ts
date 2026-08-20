import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { SupabaseService } from '../../core/services/supabase.service';
import { AppIcons } from '../../shared/icons';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  template: `
    <div class="login-page">
      <!-- Ambient Glow Behind Login Card -->
      <div class="ambient-glow"></div>

      <div class="login-card card">
        <div class="login-header">
          <div class="logo">
            <i-lucide [img]="icons.FilePenLine" [size]="24" class="logo-icon"></i-lucide>
            <span class="logo-text">PaperChecker</span>
          </div>
          @if (!isSignUp) {
            <h1>Welcome Back</h1>
            <p>Sign in to start grading papers with AI</p>
          } @else {
            <h1>Create Account</h1>
            <p>Sign up to get started with AI-powered grading</p>
          }
        </div>

        <div class="login-body">
          <form (ngSubmit)="handleAuth()">
            <div class="form-group">
              <label for="loginEmail">Email</label>
              <input
                id="loginEmail"
                type="email"
                class="input"
                [(ngModel)]="email"
                name="email"
                placeholder="name@example.com"
                required>
            </div>

            <div class="form-group">
              <label for="loginPassword">Password</label>
              <input
                id="loginPassword"
                type="password"
                class="input"
                [(ngModel)]="password"
                name="password"
                placeholder="••••••••"
                required>
            </div>

            @if (isSignUp) {
              <div class="form-group">
                <label for="confirmPassword">Confirm Password</label>
                <input
                  id="confirmPassword"
                  type="password"
                  class="input"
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
                <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
                <span>@if (isSignUp) { Creating... } @else { Signing in... }</span>
              } @else {
                <span>@if (isSignUp) { Create Account } @else { Sign In }</span>
              }
            </button>
          </form>

          @if (error) {
            <div class="error-message">
              <i-lucide [img]="icons.CircleAlert" [size]="14"></i-lucide>
              <span>{{ error }}</span>
            </div>
          }

          @if (successMessage) {
            <div class="success-message">
              <i-lucide [img]="icons.CircleCheck" [size]="14"></i-lucide>
              <span>{{ successMessage }}</span>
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
        <div class="feature card">
          <i-lucide [img]="icons.Bot" [size]="24" class="feature-icon"></i-lucide>
          <h4>AI-Powered Grading</h4>
          <p>Google Gemini AI model analyzes and grades subjective answers</p>
        </div>
        <div class="feature card">
          <i-lucide [img]="icons.ChartColumn" [size]="24" class="feature-icon"></i-lucide>
          <h4>Detailed Feedback</h4>
          <p>Get question-by-question analysis with constructive feedback</p>
        </div>
        <div class="feature card">
          <i-lucide [img]="icons.FileText" [size]="24" class="feature-icon"></i-lucide>
          <h4>PDF Reports</h4>
          <p>Generate downloadable reports for each student</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--space-xl);
      gap: var(--space-2xl);
      background-color: #000000;
      position: relative;
      overflow: hidden;
    }

    // Centered blue glow for premium Apple visual aesthetic
    .ambient-glow {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 500px;
      height: 500px;
      background: radial-gradient(circle, rgba(10, 132, 255, 0.15) 0%, rgba(10, 132, 255, 0) 70%);
      pointer-events: none;
      z-index: 0;
      filter: blur(40px);
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      padding: var(--space-xl);
      border-radius: var(--radius-2xl);
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      box-shadow: var(--shadow-modal);
      text-align: center;
      z-index: 1;
      animation: slideUp var(--transition-slow) var(--ease-spring);
    }

    .login-header {
      margin-bottom: var(--space-lg);
    }

    .logo {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-sm);
      margin-bottom: var(--space-md);
    }

    .logo-icon {
      color: var(--color-primary);
    }

    .logo-text {
      font-size: var(--font-size-xl);
      font-weight: 700;
      color: var(--color-text-primary);
      letter-spacing: -0.02em;
    }

    .login-header h1 {
      font-size: var(--font-size-xl);
      margin-bottom: var(--space-xs);
      font-weight: 700;
    }

    .login-header p {
      color: var(--color-text-secondary);
      font-size: var(--font-size-sm);
    }

    .login-body {
      margin-bottom: var(--space-md);
    }

    form {
      display: flex;
      flex-direction: column;
      gap: var(--space-md);
    }

    .btn-primary {
      width: 100%;
      padding: 12px;
      font-size: var(--font-size-base);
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
      color: var(--color-primary-light);
      font-weight: 600;
      cursor: pointer;
      text-decoration: underline;
      padding: 0;
      font-size: inherit;

      &:hover {
        color: var(--color-primary);
      }
    }

    .error-message {
      margin-top: var(--space-md);
      padding: 10px 14px;
      background: var(--color-error-bg);
      border: 1px solid rgba(255, 69, 58, 0.2);
      border-radius: var(--radius-md);
      color: var(--color-error);
      font-size: var(--font-size-sm);
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: var(--space-sm);
    }

    .success-message {
      margin-top: var(--space-md);
      padding: 10px 14px;
      background: var(--color-success-bg);
      border: 1px solid rgba(48, 209, 88, 0.2);
      border-radius: var(--radius-md);
      color: var(--color-success);
      font-size: var(--font-size-sm);
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: var(--space-sm);
    }

    .login-footer p {
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
      margin: 0;
    }

    .login-features {
      display: flex;
      gap: var(--space-md);
      max-width: 800px;
      z-index: 1;
      width: 100%;
    }

    .feature {
      flex: 1;
      padding: var(--space-lg);
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
      text-align: center;
      
      &:hover {
        transform: translateY(-2px);
      }
    }

    .feature-icon {
      display: block;
      margin: 0 auto var(--space-sm);
      color: var(--color-primary);
    }

    .feature h4 {
      font-size: var(--font-size-sm);
      margin-bottom: var(--space-xs);
      font-weight: 600;
    }

    .feature p {
      font-size: var(--font-size-xs);
      color: var(--color-text-secondary);
      margin: 0;
      line-height: 1.4;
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

  readonly icons = AppIcons;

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
        if (this.password !== this.confirmPassword) {
          this.error = 'Passwords do not match';
          this.loading = false;
          return;
        }

        if (this.password.length < 8) {
          this.error = 'Password must be at least 8 characters';
          this.loading = false;
          return;
        }

        await this.supabase.signUp(this.email, this.password);
        this.successMessage = 'Account created! Check your email for a confirmation link.';
        this.email = '';
        this.password = '';
        this.confirmPassword = '';
        this.loading = false;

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
