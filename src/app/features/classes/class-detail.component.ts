import { Component, inject, signal, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ClassService } from '../../core/services/class.service';
import { StudentService } from '../../core/services/student.service';
import { ExamService } from '../../core/services/exam.service';
import { ToastService } from '../../core/services/toast.service';
import { Class, Student, Exam, CreateStudentDto, CreateExamDto } from '../../core/models';
import { AppIcons } from '../../shared/icons';

@Component({
  selector: 'app-class-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, LucideAngularModule],
  template: `
    <div class="class-detail animate-in">
      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
        </div>
      } @else if (!classData()) {
        <div class="empty-state card">
          <div class="empty-icon-well alert">
            <i-lucide [img]="icons.CircleX" [size]="36" class="empty-state-icon"></i-lucide>
          </div>
          <h4>Class not found</h4>
          <p>The class you're looking for doesn't exist or has been deleted.</p>
          <a routerLink="/dashboard" class="btn btn-primary">Back to Dashboard</a>
        </div>
      } @else {
        <!-- Header -->
        <header class="page-header">
          <div class="breadcrumb">
            <a routerLink="/dashboard">Dashboard</a>
            <i-lucide [img]="icons.ChevronRight" [size]="12" class="breadcrumb-separator"></i-lucide>
            <span class="active-crumb">{{ classData()?.name }}</span>
          </div>
          <div class="header-content">
            <div>
              <h1>{{ classData()?.name }} {{ classData()?.division ? '- ' + classData()?.division : '' }}</h1>
              <p class="subtitle">{{ students().length }} students • {{ exams().length }} exams</p>
            </div>
            
            <div class="header-actions">
              @if (activeTab() === 'exams') {
                <button class="btn btn-primary" (click)="openExamModal()">
                  <i-lucide [img]="icons.Plus" [size]="16"></i-lucide>
                  <span>Create Exam</span>
                </button>
              } @else {
                <button class="btn btn-primary" (click)="openStudentModal()">
                  <i-lucide [img]="icons.Plus" [size]="16"></i-lucide>
                  <span>Add Student</span>
                </button>
              }
            </div>
          </div>
        </header>

        <!-- Segmented Tabs (Apple style) -->
        <div class="segmented-container">
          <div class="segmented-control">
            <button
              class="control-item"
              [class.active]="activeTab() === 'exams'"
              (click)="activeTab.set('exams')">
              <i-lucide [img]="icons.FilePenLine" [size]="14"></i-lucide>
              <span>Exams</span>
            </button>
            <button
              class="control-item"
              [class.active]="activeTab() === 'students'"
              (click)="activeTab.set('students')">
              <i-lucide [img]="icons.Users" [size]="14"></i-lucide>
              <span>Students</span>
            </button>
          </div>
        </div>

        <!-- Exams Tab -->
        @if (activeTab() === 'exams') {
          @if (exams().length === 0) {
            <div class="empty-state card">
              <div class="empty-icon-well">
                <i-lucide [img]="icons.FileText" [size]="36" class="empty-state-icon"></i-lucide>
              </div>
              <h4>No exams yet</h4>
              <p>Create your first exam to start grading papers</p>
              <button class="btn btn-primary" (click)="openExamModal()">Create Exam</button>
            </div>
          } @else {
            <div class="grid-layout">
              @for (exam of exams(); track exam.id) {
                <a [routerLink]="['/exam', exam.id]" class="exam-card card">
                  <div class="exam-card-header">
                    <div class="exam-icon-well">
                      <i-lucide [img]="icons.ClipboardList" [size]="20" class="exam-icon"></i-lucide>
                    </div>
                    <button
                      class="btn btn-icon delete-btn"
                      (click)="confirmDeleteExam(exam, $event)"
                      title="Delete Exam">
                      <i-lucide [img]="icons.Trash2" [size]="14"></i-lucide>
                    </button>
                  </div>
                  <h3>{{ exam.name }}</h3>
                  <div class="exam-meta">
                    <span><i-lucide [img]="icons.Calendar" [size]="12"></i-lucide> {{ exam.date | date:'mediumDate' }}</span>
                    <span><i-lucide [img]="icons.ChartColumn" [size]="12"></i-lucide> {{ exam.total_marks }} marks</span>
                  </div>
                  <div class="exam-status">
                    <div class="exam-progress">
                      <div
                        class="exam-progress-bar"
                        [style.width.%]="getGradedPercentage(exam)">
                      </div>
                    </div>
                    <span class="exam-progress-text">
                      {{ exam.graded_count || 0 }}/{{ exam.total_students || students().length }} graded
                    </span>
                  </div>
                </a>
              }
            </div>
          }
          <!-- Floating Action Button for Mobile -->
          <button class="btn btn-fab mobile-fab" (click)="openExamModal()" title="Create Exam">
            <i-lucide [img]="icons.Plus" [size]="20"></i-lucide>
          </button>
        }

        <!-- Students Tab -->
        @if (activeTab() === 'students') {
          <div class="card students-card">
            @if (students().length === 0) {
              <div class="empty-state" style="padding: var(--space-xl) 0;">
                <div class="empty-icon-well">
                  <i-lucide [img]="icons.Users" [size]="36" class="empty-state-icon"></i-lucide>
                </div>
                <h4>No students yet</h4>
                <p>Add students to this class to start grading their papers</p>
                <button class="btn btn-primary" (click)="openStudentModal()">
                  Add Student
                </button>
              </div>
            } @else {
              <div class="table-container">
                <table class="table">
                  <thead>
                    <tr>
                      <th style="width: 120px;">Roll No</th>
                      <th>Name</th>
                      <th style="width: 120px; text-align: right;">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (student of students(); track student.id) {
                      <tr class="student-row">
                        <td class="roll-number">{{ student.roll_number }}</td>
                        <td>
                          <a [routerLink]="[]" (click)="editStudent(student); $event.preventDefault()" class="student-link">
                            {{ student.name }}
                          </a>
                        </td>
                        <td class="actions-cell">
                          <button
                            class="btn btn-icon action-btn"
                            (click)="editStudent(student)"
                            title="Edit Student">
                            <i-lucide [img]="icons.Pencil" [size]="14"></i-lucide>
                          </button>
                          <button
                            class="btn btn-icon action-btn delete"
                            (click)="confirmDeleteStudent(student)"
                            title="Delete Student">
                            <i-lucide [img]="icons.Trash2" [size]="14"></i-lucide>
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
          <!-- Floating Action Button for Mobile -->
          <button class="btn btn-fab mobile-fab" (click)="openStudentModal()" title="Add Student">
            <i-lucide [img]="icons.Plus" [size]="20"></i-lucide>
          </button>
        }
      }

      <!-- Create/Edit Student Modal -->
      @if (showStudentModal()) {
        <div class="modal-overlay" (click)="closeStudentModal()">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingStudent() ? 'Edit' : 'Add' }} Student</h3>
              <button class="btn btn-icon" (click)="closeStudentModal()">
                <i-lucide [img]="icons.X" [size]="16"></i-lucide>
              </button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label for="rollNumber">Roll Number *</label>
                <input 
                  type="text" 
                  id="rollNumber" 
                  class="input"
                  [(ngModel)]="studentForm.roll_number"
                  placeholder="e.g., 01, 102"
                  required>
              </div>
              <div class="form-group">
                <label for="studentName">Student Name *</label>
                <input 
                  type="text" 
                  id="studentName" 
                  class="input"
                  [(ngModel)]="studentForm.name"
                  placeholder="e.g., John Doe"
                  required>
              </div>
              @if (studentError()) {
                <div class="error-message">
                  <i-lucide [img]="icons.CircleAlert" [size]="14"></i-lucide>
                  <span>{{ studentError() }}</span>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeStudentModal()">Cancel</button>
              <button 
                class="btn btn-primary" 
                (click)="saveStudent()"
                [disabled]="savingStudent() || !studentForm.name || !studentForm.roll_number">
                @if (savingStudent()) {
                  <div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>
                }
                <span>{{ editingStudent() ? 'Update' : 'Add' }} Student</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Create Exam Modal -->
      @if (showExamModal()) {
        <div class="modal-overlay" (click)="closeExamModal()">
          <div class="modal" style="max-width: 550px;" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Create Exam</h3>
              <button class="btn btn-icon" (click)="closeExamModal()">
                <i-lucide [img]="icons.X" [size]="16"></i-lucide>
              </button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label for="examName">Exam Name *</label>
                <input 
                  type="text" 
                  id="examName" 
                  class="input"
                  [(ngModel)]="examForm.name"
                  placeholder="e.g., Mid-Term Examination"
                  required>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="examDate">Date *</label>
                  <input 
                    type="date" 
                    id="examDate" 
                    class="input"
                    [(ngModel)]="examForm.date"
                    required>
                </div>
                <div class="form-group">
                  <label for="totalMarks">Total Marks *</label>
                  <input 
                    type="number" 
                    id="totalMarks" 
                    class="input"
                    [(ngModel)]="examForm.total_marks"
                    placeholder="e.g., 100"
                    min="1"
                    required>
                </div>
              </div>
              
              <div class="form-group">
                <label>Grading Strictness *</label>
                <div class="custom-select-container">
                  <button 
                    type="button" 
                    class="custom-select-trigger" 
                    (click)="toggleDifficultyDropdown($event)">
                    <span>
                      @switch (examForm.grading_difficulty) {
                        @case ('easy') { Easy - Lenient marking, more partial credit }
                        @case ('medium') { Medium - Balanced marking }
                        @case ('hard') { Hard - Strict marking, less partial credit }
                      }
                    </span>
                    <i-lucide [img]="icons.ChevronRight" [size]="16" class="select-chevron" [class.rotated]="showDifficultyDropdown()"></i-lucide>
                  </button>
                  
                  @if (showDifficultyDropdown()) {
                    <div class="custom-select-dropdown" (click)="$event.stopPropagation()">
                      <button 
                        type="button" 
                        class="dropdown-option" 
                        [class.selected]="examForm.grading_difficulty === 'easy'"
                        (click)="selectDifficulty('easy')">
                        <span>Easy - Lenient marking, more partial credit</span>
                        @if (examForm.grading_difficulty === 'easy') {
                          <i-lucide [img]="icons.Check" [size]="14" class="option-check"></i-lucide>
                        }
                      </button>
                      <button 
                        type="button" 
                        class="dropdown-option" 
                        [class.selected]="examForm.grading_difficulty === 'medium'"
                        (click)="selectDifficulty('medium')">
                        <span>Medium - Balanced marking</span>
                        @if (examForm.grading_difficulty === 'medium') {
                          <i-lucide [img]="icons.Check" [size]="14" class="option-check"></i-lucide>
                        }
                      </button>
                      <button 
                        type="button" 
                        class="dropdown-option" 
                        [class.selected]="examForm.grading_difficulty === 'hard'"
                        (click)="selectDifficulty('hard')">
                        <span>Hard - Strict marking, less partial credit</span>
                        @if (examForm.grading_difficulty === 'hard') {
                          <i-lucide [img]="icons.Check" [size]="14" class="option-check"></i-lucide>
                        }
                      </button>
                    </div>
                  }
                </div>
                <small class="field-hint">Configures how strictly the Gemini AI evaluates answers</small>
              </div>

              <!-- Penalties -->
              <div class="separator-container">
                <hr class="separator">
                <span class="separator-label">Penalties (Optional)</span>
              </div>
              
              <div class="form-row" style="margin-bottom: var(--space-md);">
                <div class="form-group">
                  <div class="checkbox-wrapper">
                    <input 
                      type="checkbox" 
                      id="handwritingCheck" 
                      [(ngModel)]="examForm.handwriting_check">
                    <label for="handwritingCheck">Handwriting Penalty</label>
                  </div>
                  @if (examForm.handwriting_check) {
                    <div class="input-with-hint">
                      <input 
                        type="number" 
                        class="input"
                        [(ngModel)]="examForm.handwriting_max_marks"
                        placeholder="Max deduction marks"
                        min="0">
                      <small>Max marks to deduct</small>
                    </div>
                  }
                </div>
                
                <div class="form-group">
                  <div class="checkbox-wrapper">
                    <input 
                      type="checkbox" 
                      id="grammarCheck" 
                      [(ngModel)]="examForm.grammar_check">
                    <label for="grammarCheck">Grammar Penalty</label>
                  </div>
                  @if (examForm.grammar_check) {
                    <div class="input-with-hint">
                      <input 
                        type="number" 
                        class="input"
                        [(ngModel)]="examForm.grammar_max_marks"
                        placeholder="Max grammar penalty"
                        min="0">
                      <small>Max marks to deduct</small>
                    </div>
                  }
                </div>
              </div>

              <!-- Upload PDFs -->
              <div class="form-group">
                <label>Question Paper (PDF) *</label>
                <div 
                  class="dropzone"
                  [class.dragover]="dragoverQP"
                  (drop)="onQuestionPaperDrop($event)"
                  (dragover)="onDragOver($event, 'qp')"
                  (dragleave)="dragoverQP = false"
                  (click)="qpInput.click()">
                  <input 
                    #qpInput
                    type="file" 
                    accept=".pdf"
                    style="display: none"
                    (change)="onQuestionPaperSelect($event)">
                  @if (questionPaperFile) {
                    <div class="file-selected" (click)="$event.stopPropagation()">
                      <i-lucide [img]="icons.FileText" [size]="16"></i-lucide>
                      <span>{{ questionPaperFile.name }}</span>
                      <button class="btn btn-icon" (click)="questionPaperFile = null" style="padding: 4px;"><i-lucide [img]="icons.X" [size]="14"></i-lucide></button>
                    </div>
                  } @else {
                    <i-lucide [img]="icons.FileText" [size]="32" class="dropzone-icon"></i-lucide>
                    <p>Drop PDF here or click to select</p>
                    <small>Question Paper</small>
                  }
                </div>
              </div>
              
              <div class="form-group">
                <label>Model Answer Key (PDF) *</label>
                <div 
                  class="dropzone"
                  [class.dragover]="dragoverAK"
                  (drop)="onAnswerKeyDrop($event)"
                  (dragover)="onDragOver($event, 'ak')"
                  (dragleave)="dragoverAK = false"
                  (click)="akInput.click()">
                  <input 
                    #akInput
                    type="file" 
                    accept=".pdf"
                    style="display: none"
                    (change)="onAnswerKeySelect($event)">
                  @if (answerKeyFile) {
                    <div class="file-selected" (click)="$event.stopPropagation()">
                      <i-lucide [img]="icons.ClipboardList" [size]="16"></i-lucide>
                      <span>{{ answerKeyFile.name }}</span>
                      <button class="btn btn-icon" (click)="answerKeyFile = null" style="padding: 4px;"><i-lucide [img]="icons.X" [size]="14"></i-lucide></button>
                    </div>
                  } @else {
                    <i-lucide [img]="icons.ClipboardList" [size]="32" class="dropzone-icon"></i-lucide>
                    <p>Drop PDF here or click to select</p>
                    <small>Model Answer Key</small>
                  }
                </div>
              </div>
              
              @if (examError()) {
                <div class="error-message">
                  <i-lucide [img]="icons.CircleAlert" [size]="14"></i-lucide>
                  <span>{{ examError() }}</span>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeExamModal()">Cancel</button>
              <button 
                class="btn btn-primary" 
                (click)="createExam()"
                [disabled]="creatingExam() || !isExamFormValid()">
                @if (creatingExam()) {
                  <div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>
                  <span>Creating...</span>
                } @else {
                  <span>Create Exam</span>
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Delete Student Confirmation -->
      @if (studentToDelete()) {
        <div class="modal-overlay" (click)="studentToDelete.set(null)">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Delete Student</h3>
              <button class="btn btn-icon" (click)="studentToDelete.set(null)"><i-lucide [img]="icons.X" [size]="16"></i-lucide></button>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ studentToDelete()?.name }}</strong>?</p>
              <div class="warning-text">
                <i-lucide [img]="icons.TriangleAlert" [size]="16"></i-lucide>
                <span>All paper submissions and grading logs linked to this student will be deleted.</span>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="studentToDelete.set(null)">Cancel</button>
              <button class="btn btn-danger" (click)="deleteStudent()">Delete</button>
            </div>
          </div>
        </div>
      }

      <!-- Delete Exam Confirmation -->
      @if (examToDelete()) {
        <div class="modal-overlay" (click)="examToDelete.set(null)">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Delete Exam</h3>
              <button class="btn btn-icon" (click)="examToDelete.set(null)"><i-lucide [img]="icons.X" [size]="16"></i-lucide></button>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ examToDelete()?.name }}</strong>?</p>
              <div class="warning-text">
                <i-lucide [img]="icons.TriangleAlert" [size]="16"></i-lucide>
                <span>This will permanently delete all submissions and grades for this exam.</span>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="examToDelete.set(null)">Cancel</button>
              <button class="btn btn-danger" (click)="deleteExam()">Delete</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .class-detail {
      padding: 0;
      max-width: 1200px;
      margin: 0 auto;
    }

    .animate-in {
      animation: fadeIn var(--transition-base) forwards;
    }

    .loading-container {
      display: flex;
      justify-content: center;
      padding: var(--space-2xl);
    }

    .page-header {
      margin-bottom: var(--space-xl);
      border-bottom: 1px solid var(--color-divider);
      padding-bottom: var(--space-md);
    }

    .breadcrumb {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
      margin-bottom: var(--space-sm);

      a {
        color: var(--color-text-secondary);
        
        &:hover {
          color: var(--color-primary);
        }
      }
      
      .active-crumb {
        color: var(--color-text-primary);
        font-weight: 500;
      }
      
      .breadcrumb-separator {
        color: var(--color-text-muted);
      }
    }

    .header-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      
      h1 {
        margin: 0 0 var(--space-xs);
        font-size: var(--font-size-2xl);
        letter-spacing: -0.02em;
        font-weight: 700;
      }
      
      .subtitle {
        color: var(--color-text-secondary);
        font-size: var(--font-size-sm);
        margin: 0;
      }
    }

    // Segmented tab controls (Apple style tab layout)
    .segmented-container {
      display: flex;
      justify-content: center;
      margin-bottom: var(--space-xl);
      
      .segmented-control {
        max-width: 320px;
      }
    }

    // Grid Layout for exams
    .grid-layout {
      display: grid;
      gap: var(--space-lg);
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    }

    .exam-card {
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

    .exam-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .exam-icon-well {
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

    .exam-card h3 {
      margin: 0;
      font-weight: 700;
      font-size: var(--font-size-base);
      color: var(--color-text-primary);
    }

    .exam-meta {
      display: flex;
      gap: var(--space-md);
      font-size: var(--font-size-sm);
      color: var(--color-text-secondary);
      font-weight: 500;

      span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
    }

    .exam-status {
      margin-top: auto;
      padding-top: var(--space-sm);
      border-top: 1px solid var(--color-divider);
    }

    .exam-progress {
      height: 6px;
      background: rgba(255, 255, 255, 0.06);
      border-radius: var(--radius-full);
      overflow: hidden;
      margin-bottom: var(--space-xs);
    }

    .exam-progress-bar {
      height: 100%;
      background: var(--color-success);
      border-radius: var(--radius-full);
      transition: width var(--transition-base);
    }

    .exam-progress-text {
      font-size: var(--font-size-xs);
      color: var(--color-text-secondary);
      font-weight: 600;
    }

    // Students Table layout
    .students-card {
      padding: var(--space-md);
      background-color: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
    }

    .student-row {
      &:hover {
        .actions-cell .action-btn {
          opacity: 1;
        }
      }
    }

    .roll-number {
      font-weight: 600;
      color: var(--color-text-secondary);
    }

    .student-link {
      color: var(--color-text-primary);
      font-weight: 600;
      text-decoration: none;
      
      &:hover {
        color: var(--color-primary);
        text-decoration: underline;
      }
    }

    .actions-cell {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-xs);
      align-items: center;
    }

    .action-btn {
      opacity: 0.4;
      color: var(--color-text-secondary);
      transition: opacity var(--transition-fast), color var(--transition-fast), background-color var(--transition-fast);
      width: 30px;
      height: 30px;

      &:hover {
        opacity: 1;
        background-color: rgba(255, 255, 255, 0.08);
        color: var(--color-text-primary);
      }
      
      &.delete:hover {
        background-color: var(--color-error-bg);
        color: var(--color-error);
      }
    }

    // Form settings inside modals
    .checkbox-wrapper {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      margin-bottom: 4px;
      font-weight: 600;
      color: var(--color-text-primary);
      font-size: var(--font-size-sm);
      
      input[type="checkbox"] {
        width: 16px;
        height: 16px;
        accent-color: var(--color-primary);
        cursor: pointer;
      }

      label { cursor: pointer; }
    }

    .separator-container {
      display: flex;
      align-items: center;
      gap: var(--space-md);
      margin: var(--space-lg) 0 var(--space-md);
    }

    .separator {
      flex: 1;
      border: none;
      border-top: 1px solid var(--color-divider);
      margin: 0;
    }

    .separator-label {
      font-size: var(--font-size-xs);
      font-weight: 700;
      text-transform: uppercase;
      color: var(--color-text-muted);
      letter-spacing: 0.08em;
    }

    .input-with-hint {
      margin-top: 6px;
      
      small {
        display: block;
        margin-top: 2px;
        font-size: 11px;
        color: var(--color-text-muted);
      }
    }

    .field-hint {
      display: block;
      font-size: var(--font-size-xs);
      color: var(--color-text-muted);
      margin-top: 4px;
    }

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
      
      &.alert {
        color: var(--color-error);
        background-color: var(--color-error-bg);
      }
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
      line-height: 1.4;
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
      .header-actions {
        display: none;
      }
      .mobile-fab {
        display: flex;
      }
    }
  `]
})
export class ClassDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private classService = inject(ClassService);
  private studentService = inject(StudentService);
  private examService = inject(ExamService);
  private toastService = inject(ToastService);

  readonly icons = AppIcons;

  classData = signal<Class | null>(null);
  students = signal<Student[]>([]);
  exams = signal<Exam[]>([]);
  loading = signal(true);
  activeTab = signal<'exams' | 'students'>('exams');

  // Custom Select Dropdown logic
  showDifficultyDropdown = signal(false);

  @HostListener('document:click')
  closeDifficultyDropdown(): void {
    this.showDifficultyDropdown.set(false);
  }

  toggleDifficultyDropdown(event: Event): void {
    event.stopPropagation();
    this.showDifficultyDropdown.update(v => !v);
  }

  selectDifficulty(difficulty: 'easy' | 'medium' | 'hard'): void {
    this.examForm.grading_difficulty = difficulty;
    this.showDifficultyDropdown.set(false);
  }

  // Student modal
  showStudentModal = signal(false);
  editingStudent = signal<Student | null>(null);
  savingStudent = signal(false);
  studentError = signal('');
  studentToDelete = signal<Student | null>(null);
  studentForm: CreateStudentDto = { name: '', roll_number: '', class_id: '' };

  // Exam modal
  showExamModal = signal(false);
  creatingExam = signal(false);
  examError = signal('');
  examToDelete = signal<Exam | null>(null);

  examForm: CreateExamDto = {
    name: '',
    date: '',
    total_marks: 0,
    grading_difficulty: 'medium',
    class_id: '',
    handwriting_check: false,
    handwriting_max_marks: 0,
    grammar_check: false,
    grammar_max_marks: 0
  };
  questionPaperFile: File | null = null;
  answerKeyFile: File | null = null;
  dragoverQP = false;
  dragoverAK = false;

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const classId = params.get('id');
      if (classId) {
        this.loadClassData(classId);
      }
    });
  }

  async loadClassData(classId: string): Promise<void> {
    try {
      const [classData, students, exams] = await Promise.all([
        this.classService.getClassById(classId),
        this.studentService.getStudentsByClass(classId),
        this.examService.getExamsByClass(classId)
      ]);

      this.classData.set(classData);
      this.students.set(students);
      this.exams.set(exams);
    } catch (error) {
      console.error('Error loading class data:', error);
    } finally {
      this.loading.set(false);
    }
  }

  getGradedPercentage(exam: Exam): number {
    const total = exam.total_students || this.students().length;
    if (total === 0) return 0;
    return ((exam.graded_count || 0) / total) * 100;
  }

  // Student methods
  openStudentModal(): void {
    this.editingStudent.set(null);
    this.studentForm = {
      name: '',
      roll_number: '',
      class_id: this.classData()?.id || ''
    };
    this.studentError.set('');
    this.showStudentModal.set(true);
  }

  editStudent(student: Student): void {
    this.editingStudent.set(student);
    this.studentForm = {
      name: student.name,
      roll_number: student.roll_number,
      class_id: student.class_id
    };
    this.studentError.set('');
    this.showStudentModal.set(true);
  }

  closeStudentModal(): void {
    this.showStudentModal.set(false);
    this.editingStudent.set(null);
  }

  async saveStudent(): Promise<void> {
    if (!this.studentForm.name || !this.studentForm.roll_number) return;

    this.savingStudent.set(true);
    this.studentError.set('');

    try {
      if (this.editingStudent()) {
        const updated = await this.studentService.updateStudent(
          this.editingStudent()!.id,
          this.studentForm
        );
        this.students.update(list =>
          list.map(s => s.id === updated.id ? updated : s)
        );
        this.toastService.showSuccess(`Student "${updated.name}" updated successfully!`);
      } else {
        const created = await this.studentService.createStudent(this.studentForm);
        this.students.update(list => [...list, created].sort((a, b) =>
          a.roll_number.localeCompare(b.roll_number)
        ));
        this.toastService.showSuccess(`Student "${created.name}" added successfully!`);
      }
      this.closeStudentModal();
    } catch (err: unknown) {
      this.studentError.set(err instanceof Error ? err.message : 'Failed to save student');
      this.toastService.showError('Failed to save student.');
    } finally {
      this.savingStudent.set(false);
    }
  }

  confirmDeleteStudent(student: Student): void {
    this.studentToDelete.set(student);
  }

  async deleteStudent(): Promise<void> {
    const student = this.studentToDelete();
    if (!student) return;

    try {
      await this.studentService.deleteStudent(student.id);
      this.students.update(list => list.filter(s => s.id !== student.id));
      this.toastService.showSuccess(`Student "${student.name}" deleted successfully!`);
      this.studentToDelete.set(null);
    } catch (error) {
      console.error('Error deleting student:', error);
      this.toastService.showError('Failed to delete student.');
    }
  }

  // Exam methods
  openExamModal(): void {
    const today = new Date().toISOString().split('T')[0];
    this.examForm = {
      name: '',
      date: today,
      total_marks: 100,
      grading_difficulty: 'medium',
      class_id: this.classData()?.id || '',
      handwriting_check: false,
      handwriting_max_marks: 0,
      grammar_check: false,
      grammar_max_marks: 0
    };
    this.questionPaperFile = null;
    this.answerKeyFile = null;
    this.examError.set('');
    this.showExamModal.set(true);
  }

  closeExamModal(): void {
    this.showExamModal.set(false);
  }

  onDragOver(event: DragEvent, type: 'qp' | 'ak'): void {
    event.preventDefault();
    if (type === 'qp') this.dragoverQP = true;
    else this.dragoverAK = true;
  }

  onQuestionPaperDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragoverQP = false;
    const file = event.dataTransfer?.files[0];
    if (file && file.type === 'application/pdf') {
      this.questionPaperFile = file;
    }
  }

  onQuestionPaperSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0]) {
      this.questionPaperFile = input.files[0];
    }
  }

  onAnswerKeyDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragoverAK = false;
    const file = event.dataTransfer?.files[0];
    if (file && file.type === 'application/pdf') {
      this.answerKeyFile = file;
    }
  }

  onAnswerKeySelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0]) {
      this.answerKeyFile = input.files[0];
    }
  }

  isExamFormValid(): boolean {
    return !!(
      this.examForm.name &&
      this.examForm.date &&
      this.examForm.total_marks > 0 &&
      this.questionPaperFile &&
      this.answerKeyFile
    );
  }

  async createExam(): Promise<void> {
    if (!this.isExamFormValid()) return;

    this.creatingExam.set(true);
    this.examError.set('');

    try {
      const created = await this.examService.createExam(this.examForm);

      // Upload files
      if (this.questionPaperFile) {
        await this.examService.uploadQuestionPaper(created.id, this.questionPaperFile);
      }
      if (this.answerKeyFile) {
        await this.examService.uploadAnswerKey(created.id, this.answerKeyFile);
      }

      created.total_students = this.students().length;
      this.exams.update(list => [created, ...list]);
      this.toastService.showSuccess(`Exam "${created.name}" created successfully!`);
      this.closeExamModal();
    } catch (err: unknown) {
      this.examError.set(err instanceof Error ? err.message : 'Failed to create exam');
      this.toastService.showError('Failed to create exam.');
    } finally {
      this.creatingExam.set(false);
    }
  }

  confirmDeleteExam(exam: Exam, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.examToDelete.set(exam);
  }

  async deleteExam(): Promise<void> {
    const exam = this.examToDelete();
    if (!exam) return;

    try {
      await this.examService.deleteExam(exam.id);
      this.exams.update(list => list.filter(e => e.id !== exam.id));
      this.toastService.showSuccess(`Exam "${exam.name}" deleted successfully!`);
      this.examToDelete.set(null);
    } catch (error) {
      console.error('Error deleting exam:', error);
      this.toastService.showError('Failed to delete exam.');
    }
  }
}
