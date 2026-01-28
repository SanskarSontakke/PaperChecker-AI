import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { ClassService } from '../../core/services/class.service';
import { Class, CreateClassDto } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <div class="dashboard">
      <header class="dashboard-header">
        <div>
          <h1>Welcome, {{ getUserName() }} 👋</h1>
          <p>Manage your classes and start grading papers</p>
        </div>
      </header>

      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
          <p>Loading your classes...</p>
        </div>
      } @else if (classes().length === 0) {
        <div class="empty-state card">
          <div class="empty-state-icon">📚</div>
          <h4>No classes yet</h4>
          <p>Create your first class to start managing exams and grading papers</p>
          <button class="btn btn-primary" (click)="openCreateModal()">
            Create Class
          </button>
        </div>
      } @else {
        <div class="grid grid-cols-3">
          @for (cls of classes(); track cls.id) {
            <a [routerLink]="['/class', cls.id]" class="class-card card">
              <div class="class-card-header">
                <span class="class-icon">📚</span>
                <button 
                  class="btn btn-icon delete-btn"
                  (click)="confirmDelete(cls, $event)">
                  🗑️
                </button>
              </div>
              <h3>{{ cls.name }}</h3>
              @if (cls.division) {
                <span class="class-division">{{ cls.division }}</span>
              }
              <div class="class-stats">
                <span>👥 {{ cls.student_count || 0 }} students</span>
              </div>
            </a>
          }
        </div>
      }

      <!-- Floating Action Button -->
      <button class="btn btn-fab" (click)="openCreateModal()" title="Create Class">
        +
      </button>

      <!-- Create Class Modal -->
      @if (showCreateModal()) {
        <div class="modal-overlay" (click)="closeCreateModal()">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Create New Class</h3>
              <button class="btn btn-icon" (click)="closeCreateModal()">✕</button>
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
                    placeholder="e.g., Class 10"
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
                    placeholder="e.g., A, B, Science">
                </div>
              </form>
              @if (error()) {
                <div class="error-message">{{ error() }}</div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeCreateModal()">Cancel</button>
              <button 
                class="btn btn-primary" 
                (click)="createClass()"
                [disabled]="creating() || !newClass.name">
                @if (creating()) {
                  <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
                  Creating...
                } @else {
                  Create Class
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
              <button class="btn btn-icon" (click)="classToDelete.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ classToDelete()?.name }}</strong>?</p>
              <p class="warning-text">⚠️ This will permanently delete all students, exams, and grading data for this class.</p>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="classToDelete.set(null)">Cancel</button>
              <button 
                class="btn btn-danger" 
                (click)="deleteClass()"
                [disabled]="deleting()">
                @if (deleting()) {
                  <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
                  Deleting...
                } @else {
                  Delete Class
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard-header {
      margin-bottom: var(--space-xl);
      border-bottom: 2px solid var(--color-border);
      padding-bottom: var(--space-lg);
    }

    .dashboard-header h1 {
      margin-bottom: var(--space-xs);
      font-weight: 900;
      text-transform: uppercase;
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--space-2xl);
      gap: var(--space-md);
      border: 2px dashed var(--color-border);
    }

    .grid {
      display: grid;
      gap: var(--space-lg);
      grid-template-columns: repeat(3, 1fr);
    }

    @media (max-width: 1024px) {
      .grid { grid-template-columns: repeat(2, 1fr); }
    }

    @media (max-width: 640px) {
      .grid { grid-template-columns: 1fr; }
    }

    .class-card {
      text-decoration: none;
      cursor: pointer;
      border: 2px solid var(--color-border);
      padding: var(--space-lg);
      background: var(--color-bg-base);
      display: flex;
      flex-direction: column;
      gap: var(--space-sm);
      transition: all 0.1s;

      &:hover {
        background: var(--color-text-primary);
        color: var(--color-bg-base);
        
        h3, .class-stats, .class-icon, .class-division {
          color: var(--color-bg-base);
        }
        
        .class-division {
          border-color: var(--color-bg-base);
        }
      }
    }

    .class-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-sm);
    }

    .class-icon {
      font-size: 2rem;
    }

    .delete-btn {
      opacity: 0.5;
      color: var(--color-error);
      border: 2px solid transparent;
      
      &:hover {
        opacity: 1;
        border-color: var(--color-error);
        background: rgba(239, 68, 68, 0.1);
      }
    }

    .class-card:hover .delete-btn {
      opacity: 1;
    }

    .class-card h3 {
      margin: 0;
      font-weight: 800;
      text-transform: uppercase;
    }

    .class-division {
      display: inline-block;
      padding: 4px 12px;
      border: 2px solid var(--color-border);
      font-size: var(--font-size-xs);
      font-weight: 800;
      text-transform: uppercase;
      align-self: flex-start;
    }

    .class-stats {
      font-size: var(--font-size-sm);
      font-weight: 600;
      color: var(--color-text-primary);
      margin-top: auto;
      padding-top: var(--space-sm);
      border-top: 1px solid var(--color-border);
    }

    .empty-state {
      text-align: center;
      padding: var(--space-3xl) var(--space-xl);
      border: 2px solid var(--color-border);
    }

    .empty-state-icon {
      font-size: 3rem;
      margin-bottom: var(--space-md);
    }

    .error-message {
      margin-top: var(--space-md);
      padding: var(--space-md);
      border: 2px solid var(--color-error);
      color: var(--color-error);
      font-weight: 800;
      font-size: var(--font-size-sm);
    }

    .warning-text {
      margin-top: var(--space-md);
      padding: var(--space-md);
      border: 2px solid var(--color-warning);
      color: var(--color-warning);
      font-weight: 800;
      font-size: var(--font-size-sm);
    }

  `]
})
export class DashboardComponent implements OnInit {
  private supabase = inject(SupabaseService);
  private classService = inject(ClassService);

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
      this.classToDelete.set(null);
    } catch (err) {
      console.error('Error deleting class:', err);
    } finally {
      this.deleting.set(false);
    }
  }
}
