import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { SupabaseService } from '../../core/services/supabase.service';
import { ClassService } from '../../core/services/class.service';
import { ToastService } from '../../core/services/toast.service';
import { Class, CreateClassDto } from '../../core/models';
import { AppIcons } from '../../shared/icons';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, LucideAngularModule],
  template: `
    <div class="dashboard animate-in">
      <header class="dashboard-header">
        <div>
          <h1>Welcome, {{ getUserName() }}</h1>
          <p class="subtitle">Manage your classes and start grading papers</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateModal()">
          <i-lucide [img]="icons.Plus" [size]="16"></i-lucide>
          <span>Create Class</span>
        </button>
      </header>

      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
          <p>Loading your classes...</p>
        </div>
      } @else if (classes().length === 0) {
        <div class="empty-state card">
          <div class="empty-icon-well">
            <i-lucide [img]="icons.BookOpen" [size]="36" class="empty-state-icon"></i-lucide>
          </div>
          <h4>No classes yet</h4>
          <p>Create your first class to start managing exams and grading papers</p>
          <button class="btn btn-primary" (click)="openCreateModal()">
            Create Class
          </button>
        </div>
      } @else {
        <div class="grid-layout">
          @for (cls of classes(); track cls.id) {
            <a [routerLink]="['/class', cls.id]" class="class-card card">
              <div class="class-card-header">
                <div class="class-icon-well">
                  <i-lucide [img]="icons.BookOpen" [size]="20" class="class-icon"></i-lucide>
                </div>
                <button
                  class="btn btn-icon delete-btn"
                  (click)="confirmDelete(cls, $event)"
                  title="Delete Class">
                  <i-lucide [img]="icons.Trash2" [size]="14"></i-lucide>
                </button>
              </div>
              
              <div class="class-card-body">
                <h3>{{ cls.name }}</h3>
                @if (cls.division) {
                  <span class="class-division">{{ cls.division }}</span>
                }
              </div>
              
              <div class="class-stats">
                <i-lucide [img]="icons.Users" [size]="14"></i-lucide>
                <span>{{ cls.student_count || 0 }} students</span>
              </div>
            </a>
          }
        </div>
      }

      <!-- Floating Action Button for mobile -->
      <button class="btn btn-fab mobile-fab" (click)="openCreateModal()" title="Create Class">
        <i-lucide [img]="icons.Plus" [size]="20"></i-lucide>
      </button>

      <!-- Create Class Modal -->
      @if (showCreateModal()) {
        <div class="modal-overlay" (click)="closeCreateModal()">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Create New Class</h3>
              <button class="btn btn-icon" (click)="closeCreateModal()">
                <i-lucide [img]="icons.X" [size]="16"></i-lucide>
              </button>
            </div>
            <div class="modal-body">
              <form (ngSubmit)="createClass()">
                <div class="form-group">
                  <label for="className">Class Name *</label>
                  <input 
                    type="text" 
                    id="className" 
                    class="input"
                    [(ngModel)]="newClass.name"
                    name="name"
                    placeholder="e.g., Mathematics 10"
                    required>
                </div>
                <div class="form-group">
                  <label for="classDivision">Division (Optional)</label>
                  <input 
                    type="text" 
                    id="classDivision" 
                    class="input"
                    [(ngModel)]="newClass.division"
                    name="division"
                    placeholder="e.g., Section A, Science">
                </div>
              </form>
              @if (error()) {
                <div class="error-message">
                  <i-lucide [img]="icons.CircleAlert" [size]="14"></i-lucide>
                  <span>{{ error() }}</span>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeCreateModal()">Cancel</button>
              <button 
                class="btn btn-primary" 
                (click)="createClass()"
                [disabled]="creating() || !newClass.name">
                @if (creating()) {
                  <div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>
                  <span>Creating...</span>
                } @else {
                  <span>Create Class</span>
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Delete Confirmation Modal -->
      @if (classToDelete()) {
        <div class="modal-overlay" (click)="classToDelete.set(null)">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Delete Class</h3>
              <button class="btn btn-icon" (click)="classToDelete.set(null)">
                <i-lucide [img]="icons.X" [size]="16"></i-lucide>
              </button>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ classToDelete()?.name }}</strong>?</p>
              <div class="warning-text">
                <i-lucide [img]="icons.TriangleAlert" [size]="16"></i-lucide>
                <span>This will permanently delete all students, exams, and grading data for this class. This action cannot be undone.</span>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="classToDelete.set(null)">Cancel</button>
              <button 
                class="btn btn-danger" 
                (click)="deleteClass()"
                [disabled]="deleting()">
                @if (deleting()) {
                  <div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>
                  <span>Deleting...</span>
                } @else {
                  <span>Delete Class</span>
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard {
      padding: 0;
      max-width: 1200px;
      margin: 0 auto;
    }

    .animate-in {
      animation: fadeIn var(--transition-base) forwards;
    }

    .dashboard-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--space-xl);
      border-bottom: 1px solid var(--color-divider);
      padding-bottom: var(--space-md);
      
      h1 {
        margin-bottom: var(--space-xs);
        font-weight: 700;
        font-size: var(--font-size-2xl);
        letter-spacing: -0.02em;
      }
      
      .subtitle {
        color: var(--color-text-secondary);
        font-size: var(--font-size-sm);
        margin: 0;
      }
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--space-2xl);
      gap: var(--space-md);
      color: var(--color-text-secondary);
    }

    // Grid Layout (Apple-style uniform spacing)
    .grid-layout {
      display: grid;
      gap: var(--space-lg);
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    }

    .class-card {
      text-decoration: none;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: var(--space-md);
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
      padding: var(--space-lg);
      transition: background var(--transition-base), border-color var(--transition-base), box-shadow var(--transition-base), transform var(--transition-base);

      &:hover {
        border-color: var(--color-border-hover);
        background-color: rgba(255, 255, 255, 0.04);
        box-shadow: var(--shadow-md);
        transform: scale(1.015);
        
        .delete-btn {
          opacity: 1;
        }
      }
    }

    .class-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .class-icon-well {
      width: 40px;
      height: 40px;
      background-color: var(--color-primary-bg);
      border-radius: var(--radius-md);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--color-primary);
    }

    .delete-btn {
      opacity: 0;
      color: var(--color-text-muted);
      transition: opacity var(--transition-fast), color var(--transition-fast), background-color var(--transition-fast);

      &:hover {
        color: var(--color-error);
        background-color: var(--color-error-bg);
      }
    }

    .class-card-body {
      display: flex;
      flex-direction: column;
      gap: var(--space-xs);
      
      h3 {
        margin: 0;
        font-weight: 700;
        font-size: var(--font-size-lg);
        color: var(--color-text-primary);
      }
    }

    .class-division {
      display: inline-block;
      padding: 2px 10px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.04);
      font-size: var(--font-size-xs);
      font-weight: 600;
      color: var(--color-text-secondary);
      align-self: flex-start;
    }

    .class-stats {
      display: flex;
      align-items: center;
      gap: var(--space-xs);
      font-size: var(--font-size-sm);
      font-weight: 500;
      color: var(--color-text-secondary);
      margin-top: auto;
      padding-top: var(--space-sm);
      border-top: 1px solid var(--color-divider);
    }

    // Empty state illustrations
    .empty-icon-well {
      width: 64px;
      height: 64px;
      background-color: rgba(255, 255, 255, 0.04);
      border-radius: var(--radius-xl);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--color-text-muted);
      margin-bottom: var(--space-sm);
    }

    .warning-text {
      display: flex;
      align-items: flex-start;
      gap: var(--space-sm);
      margin-top: var(--space-md);
      padding: var(--space-md);
      background: var(--color-error-bg);
      border: 1px solid rgba(255, 69, 58, 0.2);
      border-radius: var(--radius-md);
      color: var(--color-error);
      font-weight: 500;
      font-size: var(--font-size-sm);
      
      span {
        line-height: 1.4;
      }
    }

    .error-message {
      margin-top: var(--space-md);
      padding: 10px 14px;
      background: var(--color-error-bg);
      border: 1px solid rgba(255, 69, 58, 0.2);
      border-radius: var(--radius-md);
      color: var(--color-error);
      font-weight: 500;
      font-size: var(--font-size-sm);
      display: flex;
      align-items: center;
      gap: var(--space-sm);
    }

    .mobile-fab {
      display: none;
    }

    @media (max-width: 768px) {
      .dashboard-header {
        .btn-primary {
          display: none; // Hide top header button on mobile, use FAB
        }
      }
      .mobile-fab {
        display: flex;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private supabase = inject(SupabaseService);
  private classService = inject(ClassService);
  private toastService = inject(ToastService);

  readonly icons = AppIcons;

  classes = signal<Class[]>([]);
  loading = signal(true);
  showCreateModal = signal(false);
  creating = signal(false);
  deleting = signal(false);
  error = signal('');
  classToDelete = signal<Class | null>(null);

  newClass: CreateClassDto = {
    name: '',
    division: ''
  };

  ngOnInit(): void {
    this.loadClasses();
  }

  async loadClasses(): Promise<void> {
    try {
      const classes = await this.classService.getClasses();
      this.classes.set(classes);
    } catch (err) {
      console.error('Error loading classes:', err);
    } finally {
      this.loading.set(false);
    }
  }

  getUserName(): string {
    const user = this.supabase.user();
    return user?.user_metadata?.['full_name']?.split(' ')?.[0] || 'Teacher';
  }

  openCreateModal(): void {
    this.newClass = { name: '', division: '' };
    this.error.set('');
    this.showCreateModal.set(true);
  }

  closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  async createClass(): Promise<void> {
    if (!this.newClass.name) return;

    this.creating.set(true);
    this.error.set('');

    try {
      const created = await this.classService.createClass(this.newClass);
      this.classes.update(classes => [created, ...classes]);
      this.toastService.showSuccess(`Class "${created.name}" created successfully!`);
      this.closeCreateModal();
    } catch (err: unknown) {
      this.error.set(err instanceof Error ? err.message : 'Failed to create class');
    } finally {
      this.creating.set(false);
    }
  }

  confirmDelete(cls: Class, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.classToDelete.set(cls);
  }

  async deleteClass(): Promise<void> {
    const cls = this.classToDelete();
    if (!cls) return;

    this.deleting.set(true);

    try {
      await this.classService.deleteClass(cls.id);
      this.classes.update(classes => classes.filter(c => c.id !== cls.id));
      this.toastService.showSuccess(`Class "${cls.name}" deleted successfully!`);
      this.classToDelete.set(null);
    } catch (err) {
      console.error('Error deleting class:', err);
      this.toastService.showError('Failed to delete class.');
    } finally {
      this.deleting.set(false);
    }
  }
}
