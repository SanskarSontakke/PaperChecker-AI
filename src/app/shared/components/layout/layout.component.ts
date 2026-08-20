import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LucideAngularModule } from 'lucide-angular';
import { SupabaseService } from '../../../core/services/supabase.service';
import { ClassService } from '../../../core/services/class.service';
import { ToastService } from '../../../core/services/toast.service';
import { Class } from '../../../core/models';
import { AppIcons } from '../../icons';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <div class="layout">
      <!-- Sidebar (Apple Finder style) -->
      <aside class="sidebar" [class.open]="sidebarOpen()">
        <div class="sidebar-header">
          <a routerLink="/dashboard" class="logo">
            <i-lucide [img]="icons.FilePenLine" [size]="20" class="logo-icon"></i-lucide>
            <span class="logo-text">PaperChecker</span>
          </a>
          <button class="btn btn-icon sidebar-close" (click)="toggleSidebar()">
            <i-lucide [img]="icons.X" [size]="16"></i-lucide>
          </button>
        </div>

        <nav class="sidebar-nav">
          <div class="nav-section">
            <a
              routerLink="/dashboard"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: true }"
              class="nav-item">
              <i-lucide [img]="icons.LayoutDashboard" [size]="18" class="nav-icon"></i-lucide>
              <span>Dashboard</span>
            </a>
          </div>

          <div class="nav-section">
            <div class="nav-section-title">Classes</div>
            @if (classesLoading()) {
              <div class="nav-loading">
                <div class="spinner" style="width: 18px; height: 18px; border-width: 2px;"></div>
              </div>
            } @else if (classes().length === 0) {
              <div class="nav-empty">No classes yet</div>
            } @else {
              @for (cls of classes(); track cls.id) {
                <a
                  [routerLink]="['/class', cls.id]"
                  routerLinkActive="active"
                  class="nav-item nav-class">
                  <i-lucide [img]="icons.BookOpen" [size]="18" class="nav-icon"></i-lucide>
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
              <img [src]="getUserAvatar()!" alt="Avatar" class="user-avatar">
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
          <button class="btn btn-secondary btn-logout" (click)="signOut()">
            Sign Out
          </button>
        </div>
      </aside>

      <!-- Mobile header -->
      <header class="mobile-header">
        <button class="btn btn-icon" (click)="toggleSidebar()">
          <i-lucide [img]="icons.Menu" [size]="18"></i-lucide>
        </button>
        <a routerLink="/dashboard" class="logo">
          <i-lucide [img]="icons.FilePenLine" [size]="18" class="logo-icon"></i-lucide>
          <span class="logo-text">PaperChecker</span>
        </a>
        <div style="width: 36px"></div>
      </header>

      <!-- Main content -->
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>

      <!-- Overlay for mobile sidebar -->
      @if (sidebarOpen()) {
        <div class="sidebar-overlay" (click)="toggleSidebar()"></div>
      }

      <!-- Toast Notifications Container -->
      <div class="toast-container">
        @for (toast of toastService.toasts(); track toast.id) {
          <div class="toast toast-{{ toast.type }}">
            <div class="toast-icon">
              @switch (toast.type) {
                @case ('success') {
                  <i-lucide [img]="icons.CircleCheck" [size]="16"></i-lucide>
                }
                @case ('error') {
                  <i-lucide [img]="icons.CircleAlert" [size]="16"></i-lucide>
                }
                @case ('info') {
                  <i-lucide [img]="icons.Bot" [size]="16"></i-lucide>
                }
              }
            </div>
            <div class="toast-message">{{ toast.message }}</div>
          </div>
        }
      </div>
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
      background: var(--color-bg-elevated-1);
      border-right: 1px solid var(--color-border);
      display: flex;
      flex-direction: column;
      z-index: 200;
      transition: transform var(--transition-base);
    }

    /* Header */
    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: var(--header-height);
      padding: 0 20px;
      border-bottom: 1px solid var(--color-divider);
    }

    .sidebar-close { 
      display: none; 
      width: 28px;
      height: 28px;
    }

    .logo {
      display: flex; 
      align-items: center; 
      gap: 10px;
      text-decoration: none; 
      color: var(--color-text-primary);
    }
    .logo-icon { 
      color: var(--color-primary); 
    }
    .logo-text { 
      font-size: 1.05rem; 
      font-weight: 700; 
      letter-spacing: -0.02em; 
    }

    /* Nav Navigation (Finder-Style Sidebar Selection) */
    .sidebar-nav {
      flex: 1;
      overflow-y: auto;
      padding: 20px 12px;
    }

    .nav-section { 
      margin-bottom: var(--space-lg); 
    }
    .nav-section-title {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--color-text-muted);
      margin-bottom: 8px;
      padding: 0 10px;
    }

    .nav-item {
      display: flex; 
      align-items: center; 
      gap: 10px;
      padding: 8px 12px;
      border-radius: var(--radius-md);
      color: var(--color-text-secondary);
      text-decoration: none;
      transition: background var(--transition-fast), color var(--transition-fast);
      margin-bottom: 2px;
      font-weight: 500;
      font-size: var(--font-size-sm);

      &:hover {
        background: var(--color-bg-hover);
        color: var(--color-text-primary);
      }

      &.active {
        background: rgba(255, 255, 255, 0.08);
        color: var(--color-text-primary);
        font-weight: 600;
        
        .nav-icon {
          color: var(--color-primary);
        }
      }
    }

    .nav-icon { 
      flex-shrink: 0; 
      color: var(--color-text-muted);
      transition: color var(--transition-fast);
    }
    .nav-label { 
      flex: 1; 
      white-space: nowrap; 
      overflow: hidden; 
      text-overflow: ellipsis; 
    }

    .nav-badge {
      font-size: 0.68rem;
      padding: 1px 8px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-full);
      font-weight: 600;
      color: var(--color-text-secondary);
    }

    .nav-loading, .nav-empty {
      padding: 12px; 
      text-align: center;
      color: var(--color-text-muted); 
      font-size: 0.8rem;
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-md);
    }

    /* Footer */
    .sidebar-footer {
      padding: 18px;
      border-top: 1px solid var(--color-divider);
      background: var(--color-bg-elevated-1);
    }

    .user-info {
      display: flex; 
      align-items: center; 
      gap: 10px; 
      margin-bottom: 14px;
    }
    
    .user-avatar, .user-avatar-placeholder {
      width: 32px; 
      height: 32px; 
      border-radius: var(--radius-full); 
      flex-shrink: 0;
    }
    
    .user-avatar-placeholder {
      display: flex; 
      align-items: center; 
      justify-content: center;
      background: var(--color-bg-surface-2);
      color: var(--color-text-primary);
      font-weight: 600; 
      font-size: 0.8rem;
      border: 1px solid var(--color-border);
    }

    .user-details { 
      flex: 1; 
      min-width: 0; 
    }
    .user-name { 
      font-weight: 600; 
      font-size: 0.85rem; 
      white-space: nowrap; 
      overflow: hidden; 
      text-overflow: ellipsis;
      color: var(--color-text-primary);
    }
    .user-email { 
      font-size: 0.72rem; 
      color: var(--color-text-muted); 
      white-space: nowrap; 
      overflow: hidden; 
      text-overflow: ellipsis; 
    }
    
    .btn-logout {
      width: 100%;
      font-size: 0.8rem;
      padding: 6px 12px;
    }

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
      box-sizing: border-box;
      background-color: var(--color-bg-base);
    }

    /* Responsive mobile layout */
    @media (max-width: 768px) {
      .sidebar {
        transform: translateX(-100%);
        box-shadow: var(--shadow-modal);
      }
      .sidebar.open { transform: translateX(0); }
      .sidebar-close { display: flex; }

      .mobile-header {
        display: flex; 
        align-items: center; 
        justify-content: space-between;
        position: fixed; 
        top: 0; 
        left: 0; 
        right: 0;
        height: var(--header-height);
        padding: 0 16px;
        background: var(--color-bg-elevated-1);
        border-bottom: 1px solid var(--color-divider);
        z-index: 100;
      }

      .main-content {
        margin-left: 0;
        padding: 20px;
        padding-top: calc(var(--header-height) + 20px);
      }

      .sidebar-overlay {
        display: block; 
        position: fixed; 
        inset: 0;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(5px);
        -webkit-backdrop-filter: blur(5px);
        z-index: 150;
      }
    }
  `]
})
export class LayoutComponent implements OnInit {
  private supabase = inject(SupabaseService);
  private classService = inject(ClassService);
  private router = inject(Router);
  toastService = inject(ToastService);

  readonly icons = AppIcons;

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
