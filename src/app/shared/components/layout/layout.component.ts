import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../core/services/supabase.service';
import { ClassService } from '../../../core/services/class.service';
import { Class } from '../../../core/models';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="layout">
      <!-- Sidebar -->
      <aside class="sidebar" [class.open]="sidebarOpen()">
        <div class="sidebar-header">
          <a routerLink="/dashboard" class="logo">
            <span class="logo-icon">📝</span>
            <span class="logo-text">PaperChecker</span>
          </a>
          <button class="btn btn-icon sidebar-close" (click)="toggleSidebar()">
            ✕
          </button>
        </div>

        <nav class="sidebar-nav">
          <div class="nav-section">
            <a 
              routerLink="/dashboard" 
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: true }"
              class="nav-item">
              <span class="nav-icon">🏠</span>
              <span>Dashboard</span>
            </a>
          </div>

          <div class="nav-section">
            <div class="nav-section-title">Classes</div>
            @if (classesLoading()) {
              <div class="nav-loading">
                <div class="spinner" style="width: 20px; height: 20px;"></div>
              </div>
            } @else if (classes().length === 0) {
              <div class="nav-empty">No classes yet</div>
            } @else {
              @for (cls of classes(); track cls.id) {
                <a 
                  [routerLink]="['/class', cls.id]" 
                  routerLinkActive="active"
                  class="nav-item nav-class">
                  <span class="nav-icon">📚</span>
                  <span class="nav-label">{{ cls.name }}</span>
                  @if (cls.division) {
                    <span class="nav-badge">{{ cls.division }}</span>
                  }
                </a>
              }
            }
          </div>
        </nav>

        <div class="sidebar-footer">
          <div class="user-info">
            @if (getUserAvatar()) {
              <img [src]="getUserAvatar()" alt="Avatar" class="user-avatar">
            } @else {
              <div class="user-avatar-placeholder">
                {{ getUserInitials() }}
              </div>
            }
            <div class="user-details">
              <div class="user-name">{{ getUserName() }}</div>
              <div class="user-email">{{ user()?.email }}</div>
            </div>
          </div>
          <button class="btn btn-secondary" (click)="signOut()">
            Sign Out
          </button>
        </div>
      </aside>

      <!-- Mobile header -->
      <header class="mobile-header">
        <button class="btn btn-icon" (click)="toggleSidebar()">
          ☰
        </button>
        <a routerLink="/dashboard" class="logo">
          <span class="logo-icon">📝</span>
          <span class="logo-text">PaperChecker</span>
        </a>
        <div style="width: 40px"></div>
      </header>

      <!-- Main content -->
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>

      <!-- Overlay for mobile sidebar -->
      @if (sidebarOpen()) {
        <div class="sidebar-overlay" (click)="toggleSidebar()"></div>
      }
    </div>
  `,
  styles: [`
    .layout {
      display: flex;
      min-height: 100vh;
      background: var(--color-bg-base);
    }

    .sidebar {
      width: var(--sidebar-width);
      height: 100vh;
      position: fixed;
      left: 0;
      top: 0;
      background: var(--color-bg-base);
      border-right: 2px solid var(--color-border);
      display: flex;
      flex-direction: column;
      z-index: 200;
      transition: transform 0.2s ease;
    }

    /* Header */
    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: var(--header-height);
      padding: 0 24px;
      border-bottom: 2px solid var(--color-border);
    }
    
    .sidebar-close { display: none; }

    .logo {
      display: flex; align-items: center; gap: 12px;
      text-decoration: none; color: var(--color-text-primary);
    }
    .logo-icon { font-size: 1.5rem; }
    .logo-text { font-size: 1.1rem; font-weight: 800; letter-spacing: -0.025em; text-transform: uppercase; }

    /* Nav */
    .sidebar-nav {
      flex: 1;
      overflow-y: auto;
      padding: 24px 16px;
    }

    .nav-section { margin-bottom: 32px; }
    .nav-section-title {
      font-size: 0.75rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--color-text-primary);
      margin-bottom: 12px;
      padding: 0 12px;
    }

    .nav-item {
      display: flex; align-items: center; gap: 12px;
      padding: 12px;
      border-radius: var(--radius-md);
      color: var(--color-text-primary);
      text-decoration: none;
      transition: all 0.1s ease;
      margin-bottom: 8px;
      border: 2px solid transparent;
      font-weight: 600;

      &:hover {
        background: var(--color-bg-hover);
        border-color: var(--color-text-primary);
      }

      &.active {
        background: var(--color-text-primary);
        color: var(--color-bg-base);
        border-color: var(--color-text-primary);
      }
    }
    
    .nav-icon { font-size: 1.1rem; }
    .nav-label { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    
    .nav-badge {
      font-size: 0.7rem;
      padding: 2px 8px;
      background: transparent;
      border: 2px solid currentColor;
      font-weight: 800;
    }

    .nav-loading, .nav-empty {
      padding: 12px; text-align: center;
      color: var(--color-text-muted); font-size: 0.875rem;
      border: 2px dashed var(--color-border);
    }

    /* Footer */
    .sidebar-footer {
      padding: 24px;
      border-top: 1px solid var(--color-border);
      background: var(--color-bg-surface);
    }

    .user-info {
        display: flex; align-items: center; gap: 12px; margin-bottom: 16px;
    }
    
    .user-avatar, .user-avatar-placeholder {
        width: 36px; height: 36px; border-radius: var(--radius-full); flex-shrink: 0;
    }
    
    .user-avatar-placeholder {
        display: flex; align-items: center; justify-content: center;
        background: var(--color-bg-hover);
        color: var(--color-text-primary);
        font-weight: 600; font-size: 0.875rem;
        border: 1px solid var(--color-border);
    }

    .user-details { flex: 1; min-width: 0; }
    .user-name { font-weight: 500; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .user-email { font-size: 0.75rem; color: var(--color-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    
    .sidebar-footer .btn { width: 100%; justify-content: center; }

    /* Mobile Header */
    .mobile-header { display: none; }
    .sidebar-overlay { display: none; }

    /* Main Content */
    .main-content {
      flex: 1;
      margin-left: var(--sidebar-width);
      padding: 32px;
      min-height: 100vh;
      overflow-x: hidden;
    }

    /* Responsive */
    @media (max-width: 768px) {
      .sidebar {
        transform: translateX(-100%);
        box-shadow: 0 0 40px rgba(0,0,0,0.5);
      }
      .sidebar.open { transform: translateX(0); }
      .sidebar-close { display: flex; }

      .mobile-header {
        display: flex; align-items: center; justify-content: space-between;
        position: fixed; top: 0; left: 0; right: 0;
        height: var(--header-height);
        padding: 0 16px;
        background: var(--color-bg-secondary);
        border-bottom: 1px solid var(--color-border);
        z-index: 100;
      }

      .main-content {
        margin-left: 0;
        padding: 16px;
        padding-top: calc(var(--header-height) + 16px);
      }

      .sidebar-overlay {
        display: block; position: fixed; inset: 0;
        background: rgba(0,0,0,0.7);
        backdrop-filter: blur(2px);
        z-index: 150;
      }
    }
  `]
})
export class LayoutComponent implements OnInit {
  private supabase = inject(SupabaseService);
  private classService = inject(ClassService);
  private router = inject(Router);

  user = this.supabase.user;
  classes = signal<Class[]>([]);
  classesLoading = signal(true);
  sidebarOpen = signal(false);

  ngOnInit(): void {
    this.loadClasses();
  }

  async loadClasses(): Promise<void> {
    try {
      const classes = await this.classService.getClasses();
      this.classes.set(classes);
    } catch (error) {
      console.error('Error loading classes:', error);
    } finally {
      this.classesLoading.set(false);
    }
  }

  toggleSidebar(): void {
    this.sidebarOpen.update(v => !v);
  }

  getUserInitials(): string {
    const metadata = this.user()?.user_metadata as Record<string, string> | undefined;
    const name = metadata?.['full_name'] || this.user()?.email || '';
    return String(name).split(' ').map((n: string) => n[0] || '').join('').toUpperCase().slice(0, 2);
  }

  getUserName(): string {
    const metadata = this.user()?.user_metadata as Record<string, string> | undefined;
    return metadata?.['full_name'] || 'Teacher';
  }

  getUserAvatar(): string | null {
    const metadata = this.user()?.user_metadata as Record<string, string> | undefined;
    return metadata?.['avatar_url'] || null;
  }

  async signOut(): Promise<void> {
    await this.supabase.signOut();
    this.router.navigate(['/login']);
  }
}
