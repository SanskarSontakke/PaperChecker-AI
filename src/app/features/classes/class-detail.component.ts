import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ClassService } from '../../core/services/class.service';
import { StudentService } from '../../core/services/student.service';
import { ExamService } from '../../core/services/exam.service';
import { Class, Student, Exam, CreateStudentDto, CreateExamDto } from '../../core/models';

@Component({
  selector: 'app-class-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  template: `
    <div class="class-detail">
      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
        </div>
      } @else if (!classData()) {
        <div class="empty-state card">
          <div class="empty-state-icon">❌</div>
          <h4>Class not found</h4>
          <p>The class you're looking for doesn't exist or has been deleted.</p>
          <a routerLink="/dashboard" class="btn btn-primary">Back to Dashboard</a>
        </div>
      } @else {
        <!-- Header -->
        <header class="page-header">
          <div class="breadcrumb">
            <a routerLink="/dashboard">Dashboard</a>
            <span>/</span>
            <span>{{ classData()?.name }}</span>
          </div>
          <div class="header-content">
            <div>
              <h1>{{ classData()?.name }} {{ classData()?.division ? '- ' + classData()?.division : '' }}</h1>
              <p>{{ students().length }} students • {{ exams().length }} exams</p>
            </div>
          </div>
        </header>

        <!-- Tabs -->
        <div class="tabs">
          <button 
            class="tabs-tab" 
            [class.active]="activeTab() === 'exams'"
            (click)="activeTab.set('exams')">
            📝 Exams
          </button>
          <button 
            class="tabs-tab" 
            [class.active]="activeTab() === 'students'"
            (click)="activeTab.set('students')">
            👥 Students
          </button>
        </div>

        <!-- Exams Tab -->
        @if (activeTab() === 'exams') {
          @if (exams().length === 0) {
            <div class="empty-state card">
              <div class="empty-state-icon">📄</div>
              <h4>No exams yet</h4>
              <p>Create your first exam to start grading papers</p>
              <button class="btn btn-primary" (click)="openExamModal()">Create Exam</button>
            </div>
          } @else {
            <div class="grid grid-cols-3">
              @for (exam of exams(); track exam.id) {
                <a [routerLink]="['/exam', exam.id]" class="exam-card card">
                  <div class="exam-card-header">
                    <span class="exam-icon">📋</span>
                    <button 
                      class="btn btn-icon delete-btn"
                      (click)="confirmDeleteExam(exam, $event)">
                      🗑️
                    </button>
                  </div>
                  <h3>{{ exam.name }}</h3>
                  <div class="exam-meta">
                    <span>📅 {{ exam.date | date:'mediumDate' }}</span>
                    <span>📊 {{ exam.total_marks }} marks</span>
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
          <button class="btn btn-fab" (click)="openExamModal()" title="Create Exam">+</button>
        }

        <!-- Students Tab -->
        @if (activeTab() === 'students') {
          <div class="card">
            <div class="card-header">
              <h3>Students</h3>
              <button class="btn btn-primary" (click)="openStudentModal()">
                Add Student
              </button>
            </div>
            @if (students().length === 0) {
              <div class="empty-state">
                <div class="empty-state-icon">👥</div>
                <h4>No students yet</h4>
                <p>Add students to this class to start grading their papers</p>
              </div>
            } @else {
              <div class="table-container">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Roll No</th>
                      <th>Name</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (student of students(); track student.id) {
                      <tr>
                        <td>{{ student.roll_number }}</td>
                        <td><a [routerLink]="[]" (click)="editStudent(student); $event.preventDefault()" class="student-link">{{ student.name }}</a></td>
                        <td>
                          <button 
                            class="btn btn-icon"
                            (click)="editStudent(student)"
                            title="Edit">
                            ✏️
                          </button>
                          <button 
                            class="btn btn-icon"
                            (click)="confirmDeleteStudent(student)"
                            title="Delete">
                            🗑️
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        }
      }

      <!-- Create/Edit Student Modal -->
      @if (showStudentModal()) {
        <div class="modal-overlay" (click)="closeStudentModal()">
          <div class="modal" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingStudent() ? 'Edit' : 'Add' }} Student</h3>
              <button class="btn btn-icon" (click)="closeStudentModal()">✕</button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label for="rollNumber">Roll Number *</label>
                <input 
                  type="text" 
                  id="rollNumber" 
                  class="input"
                  [(ngModel)]="studentForm.roll_number"
                  placeholder="e.g., 001">
              </div>
              <div class="form-group">
                <label for="studentName">Student Name *</label>
                <input 
                  type="text" 
                  id="studentName" 
                  class="input"
                  [(ngModel)]="studentForm.name"
                  placeholder="e.g., John Doe">
              </div>
              @if (studentError()) {
                <div class="error-message">{{ studentError() }}</div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeStudentModal()">Cancel</button>
              <button 
                class="btn btn-primary" 
                (click)="saveStudent()"
                [disabled]="savingStudent() || !studentForm.name || !studentForm.roll_number">
                @if (savingStudent()) {
                  <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
                }
                {{ editingStudent() ? 'Update' : 'Add' }} Student
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Create Exam Modal -->
      @if (showExamModal()) {
        <div class="modal-overlay" (click)="closeExamModal()">
          <div class="modal" style="max-width: 600px;" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>Create Exam</h3>
              <button class="btn btn-icon" (click)="closeExamModal()">✕</button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label for="examName">Exam Name *</label>
                <input 
                  type="text" 
                  id="examName" 
                  class="input"
                  [(ngModel)]="examForm.name"
                  placeholder="e.g., Mid-Term Examination">
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="examDate">Date *</label>
                  <input 
                    type="date" 
                    id="examDate" 
                    class="input"
                    [(ngModel)]="examForm.date">
                </div>
                <div class="form-group">
                  <label for="totalMarks">Total Marks *</label>
                  <input 
                    type="number" 
                    id="totalMarks" 
                    class="input"
                    [(ngModel)]="examForm.total_marks"
                    placeholder="e.g., 100"
                    min="1">
                </div>
              </div>
              <div class="form-group">
                <label for="difficulty">Grading Strictness *</label>
                <select 
                  id="difficulty" 
                  class="input"
                  [(ngModel)]="examForm.grading_difficulty">
                  <option value="easy">😊 Easy - Lenient marking, more partial credit</option>
                  <option value="medium">📝 Medium - Balanced marking</option>
                  <option value="hard">⚡ Hard - Strict marking, less partial credit</option>
                </select>
                <small class="field-hint">How strictly should the AI grade answers</small>
              </div>

              <!-- Handwriting & Grammar Checks -->
              <!-- Handwriting & Grammar Checks -->
               <div class="separator-container">
                <hr class="separator">
                <span class="separator-label">Penalties (Optional)</span>
               </div>
              <div class="form-row">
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
                        placeholder="Max marks to cut"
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
                    <div class="file-selected">
                      <span>📄</span>
                      <span>{{ questionPaperFile.name }}</span>
                      <button class="btn btn-icon" (click)="questionPaperFile = null; $event.stopPropagation()">✕</button>
                    </div>
                  } @else {
                    <div class="dropzone-icon">📄</div>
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
                    <div class="file-selected">
                      <span>📄</span>
                      <span>{{ answerKeyFile.name }}</span>
                      <button class="btn btn-icon" (click)="answerKeyFile = null; $event.stopPropagation()">✕</button>
                    </div>
                  } @else {
                    <div class="dropzone-icon">📋</div>
                    <p>Drop PDF here or click to select</p>
                    <small>Model Answer Key</small>
                  }
                </div>
              </div>
              @if (examError()) {
                <div class="error-message">{{ examError() }}</div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeExamModal()">Cancel</button>
              <button 
                class="btn btn-primary" 
                (click)="createExam()"
                [disabled]="creatingExam() || !isExamFormValid()">
                @if (creatingExam()) {
                  <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
                  Creating...
                } @else {
                  Create Exam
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
              <button class="btn btn-icon" (click)="studentToDelete.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ studentToDelete()?.name }}</strong>?</p>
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
              <button class="btn btn-icon" (click)="examToDelete.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ examToDelete()?.name }}</strong>?</p>
              <p class="warning-text">⚠️ This will delete all grading data for this exam.</p>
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
    .loading-container {
      display: flex;
      justify-content: center;
      padding: var(--space-2xl);
    }

    .page-header {
      margin-bottom: var(--space-xl);
    }

    .breadcrumb {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      font-size: var(--font-size-sm);
      color: var(--color-text-primary);
      margin-bottom: var(--space-md);

      a {
        color: var(--color-text-primary);
        text-decoration: underline;

        &:hover {
          color: var(--color-primary-light);
        }
      }
    }

    .header-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .header-content h1 {
      margin-bottom: var(--space-xs);
      font-weight: 900;
      text-transform: uppercase;
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-lg);
    }

    .exam-card {
      text-decoration: none;
      border: 2px solid var(--color-border);
    }

    .exam-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: var(--space-md);
    }

    .exam-icon {
      font-size: 1.5rem;
    }

    .delete-btn {
      opacity: 0.5;
      transition: opacity var(--transition-fast);
      border: 2px solid transparent;
      
      &:hover {
        opacity: 1;
        border-color: var(--color-error);
      }
    }

    .exam-card:hover .delete-btn,
    .card:hover .delete-btn {
      opacity: 1;
    }

    .exam-meta {
      display: flex;
      gap: var(--space-md);
      font-size: var(--font-size-sm);
      color: var(--color-text-primary);
      margin-bottom: var(--space-md);
      font-weight: 600;
    }

    .exam-status {
      margin-top: var(--space-md);
    }

    .exam-progress {
      height: 8px;
      background: var(--color-bg-hover);
      border: 2px solid var(--color-border);
      overflow: hidden;
      margin-bottom: var(--space-xs);
    }

    .exam-progress-bar {
      height: 100%;
      background: var(--color-success);
      transition: width var(--transition-base);
    }

    .exam-progress-text {
      font-size: var(--font-size-xs);
      color: var(--color-text-primary);
      font-weight: 800;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--space-md);
    }

    .file-selected {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      padding: var(--space-md);
      background: var(--color-bg-hover);
      border: 2px solid var(--color-border);
    }

    .dropzone {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--space-xl) var(--space-lg);
      min-height: 120px;
      border: 3px dashed var(--color-border);
      background: var(--color-bg-hover);
      cursor: pointer;
      transition: all 0.2s ease;
      text-align: center;

      &:hover {
        border-color: var(--color-primary);
        background: rgba(255, 255, 255, 0.02);
      }

      &.dragover {
        border-color: var(--color-primary);
        background: rgba(var(--color-primary-rgb), 0.1);
        border-style: solid;
      }
    }

    .dropzone-icon {
      font-size: 2.5rem;
      margin-bottom: var(--space-sm);
      opacity: 0.7;
    }

    .dropzone p {
      margin: 0;
      font-weight: 600;
      color: var(--color-text-primary);
    }

    .dropzone small {
      color: var(--color-text-secondary);
      font-size: var(--font-size-xs);
      margin-top: var(--space-xs);
    }



    .checkbox-wrapper {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
      font-weight: 600;
      color: var(--color-text-primary);
      input[type="checkbox"] {
        width: 18px;
        height: 18px;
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
      border-top: 1px solid var(--color-border);
      margin: 0;
    }

    .separator-label {
      font-size: var(--font-size-xs);
      font-weight: 800;
      text-transform: uppercase;
      color: var(--color-text-secondary);
      letter-spacing: 0.1em;
    }

    .input-with-hint {
      margin-top: 8px;
      
      small {
        display: block;
        margin-top: 4px;
        font-size: 11px;
        color: var(--color-text-secondary);
      }
    }

    .field-hint {
      display: block;
      font-size: var(--font-size-xs);
      color: var(--color-text-secondary);
      margin-top: var(--space-xs);
    }

    .error-message {
      margin-top: var(--space-md);
      padding: var(--space-md);
      background: transparent;
      border: 2px solid var(--color-error);
      color: var(--color-error);
      font-size: var(--font-size-sm);
      font-weight: 800;
    }

    .tabs {
      display: flex;
      gap: var(--space-sm);
      margin-bottom: var(--space-lg);
      border-bottom: 2px solid var(--color-border);
      padding-bottom: 0;
    }

    .tabs-tab {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-sm);
      padding: 16px;
      font-size: var(--font-size-md);
      font-weight: 800;
      color: var(--color-text-primary);
      background: transparent;
      border: 2px solid transparent;
      border-bottom: none;
      cursor: pointer;
      transition: all 0.1s;
      text-transform: uppercase;
      letter-spacing: 0.1em;

      &:hover {
        background: var(--color-bg-hover);
        border-color: var(--color-border);
      }
    }

    .tabs-tab.active {
      color: var(--color-bg-base);
      background: var(--color-text-primary);
      border: 2px solid var(--color-text-primary);
    }

    /* Grid Layout for Exams */
    .grid {
      display: grid;
      gap: var(--space-lg);
    }
    
    .grid-cols-3 { grid-template-columns: repeat(3, 1fr); }
    @media (max-width: 1024px) { .grid-cols-3 { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 640px) { .grid-cols-3 { grid-template-columns: 1fr; } }
  `]
})
export class ClassDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private classService = inject(ClassService);
  private studentService = inject(StudentService);
  private examService = inject(ExamService);

  classData = signal<Class | null>(null);
  students = signal<Student[]>([]);
  exams = signal<Exam[]>([]);
  loading = signal(true);
  activeTab = signal<'exams' | 'students'>('exams');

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
    // React to route parameter changes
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
      } else {
        const created = await this.studentService.createStudent(this.studentForm);
        this.students.update(list => [...list, created].sort((a, b) =>
          a.roll_number.localeCompare(b.roll_number)
        ));
      }
      this.closeStudentModal();
    } catch (err: unknown) {
      this.studentError.set(err instanceof Error ? err.message : 'Failed to save student');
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
      this.studentToDelete.set(null);
    } catch (error) {
      console.error('Error deleting student:', error);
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
      this.closeExamModal();
    } catch (err: unknown) {
      this.examError.set(err instanceof Error ? err.message : 'Failed to create exam');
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
      this.examToDelete.set(null);
    } catch (error) {
      console.error('Error deleting exam:', error);
    }
  }
}
