import { Component, inject, signal, OnInit, OnDestroy, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ExamService } from '../../core/services/exam.service';
import { StudentService } from '../../core/services/student.service';
import { GradingService, GradingState } from '../../core/services/grading.service';
import { Exam, Student, Submission, GradingResult } from '../../core/models';
import { PdfService } from '../../core/services/pdf.service';

interface StudentWithSubmission extends Student {
  submission?: Submission;
}

@Component({
  selector: 'app-exam-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="exam-detail">
      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
        </div>
      } @else if (!exam()) {
        <div class="empty-state card">
          <div class="empty-state-icon">❌</div>
          <h4>Exam not found</h4>
          <a routerLink="/dashboard" class="btn btn-primary">Back to Dashboard</a>
        </div>
      } @else {
        <!-- Header -->
        <header class="page-header">
          <div class="breadcrumb">
            <a routerLink="/dashboard">Dashboard</a>
            <span>/</span>
            <a [routerLink]="['/class', exam()?.class_id]">Class</a>
            <span>/</span>
            <span>{{ exam()?.name }}</span>
          </div>
          <div class="header-content">
            <div>
              <h1>{{ exam()?.name }}</h1>
              <p>{{ exam()?.date | date:'longDate' }} • {{ exam()?.total_marks }} marks</p>
            </div>
            <div class="header-stats">
              <div class="stat-card">
                <div class="stat-value">{{ gradedCount() }}/{{ students().length }}</div>
                <div class="stat-label">Graded</div>
              </div>
              @if (averageScore() !== null) {
                <div class="stat-card">
                  <div class="stat-value">{{ averageScore() | number:'1.1-1' }}</div>
                  <div class="stat-label">Average</div>
                </div>
              }
            </div>
          </div>
        </header>



        <!-- Student List -->
        <div class="card">
          <div class="table-container">
            <table class="table student-table">
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Marks</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (student of studentsWithSubmissions(); track student.id) {
                  <tr 
                    class="student-row"
                    [class.selected]="selectedStudent()?.id === student.id"
                    (click)="selectStudent(student)">
                    <td>{{ student.roll_number }}</td>
                    <td>{{ student.name }}</td>
                    <td>
                      @switch (student.submission?.status) {
                        @case ('pending') {
                          <span class="badge badge-pending">⚪ Pending</span>
                        }
                        @case ('processing') {
                          <span class="badge badge-processing">🔵 Processing</span>
                        }
                        @case ('graded') {
                          <span class="badge badge-graded">🟢 Graded</span>
                        }
                        @case ('error') {
                          <span class="badge badge-error">🔴 Error</span>
                        }
                        @default {
                          <span class="badge badge-pending">⚪ Pending</span>
                        }
                      }
                    </td>
                    <td>
                      @if (student.submission?.status === 'graded') {
                        {{ student.submission?.marks_obtained }} / {{ exam()?.total_marks }}
                      } @else {
                        -
                      }
                    </td>
                    <td>
                      <button 
                        class="btn btn-sm"
                        [class.btn-success-outline]="student.submission?.status === 'graded'"
                        [class.btn-error-outline]="student.submission?.status === 'error' || student.submission?.status === 'processing'"
                        [class.btn-white-outline]="!student.submission?.status || student.submission?.status === 'pending'"
                        (click)="student.submission?.status === 'processing' 
                          ? resetProcessing(student, $event) 
                          : openGradingModal(student, $event)">
                        @if (student.submission?.status === 'graded') {
                          View Result
                        } @else if (student.submission?.status === 'error') {
                          Retry
                        } @else if (student.submission?.status === 'processing') {
                          Cancel
                        } @else {
                          Grade Paper
                        }
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (students().length === 0) {
            <div class="empty-state">
              <div class="empty-state-icon">👥</div>
              <h4>No students in this class</h4>
              <p>Add students to the class first before grading</p>
            </div>
          }
        </div>
      }

      <!-- Grading Modal -->
      @if (showGradingModal()) {
        <div class="modal-overlay grading-overlay">
          <div class="grading-modal" (click)="$event.stopPropagation()">
            @switch (gradingState()) {
              <!-- Upload State -->
              @case ('idle') {
                <div class="modal-header">
                  <h3>Grade Paper - {{ selectedStudent()?.name }}</h3>
                  <button class="btn btn-icon" (click)="closeGradingModal()">✕</button>
                </div>
                <div class="modal-body">
                  <div 
                    class="dropzone large"
                    [class.dragover]="dragover"
                    (drop)="onFileDrop($event)"
                    (dragover)="onDragOver($event)"
                    (dragleave)="dragover = false"
                    (click)="fileInput.click()">
                    <input 
                      #fileInput
                      type="file" 
                      accept=".pdf,image/*"
                      style="display: none"
                      (change)="onFileSelect($event)">
                    @if (submissionFile) {
                      <div class="file-preview">
                        <span class="file-icon">📄</span>
                        <div class="file-info">
                          <strong>{{ submissionFile.name }}</strong>
                          <small>{{ formatFileSize(submissionFile.size) }}</small>
                        </div>
                        <button class="btn btn-icon" (click)="submissionFile = null; $event.stopPropagation()">✕</button>
                      </div>
                    } @else {
                      <div class="dropzone-icon">📤</div>
                      <h4>Upload Answer Sheet</h4>
                      <p>Drop the student's answer sheet here</p>
                      <small>Accepts PDF or Images</small>
                    }
                  </div>
                  @if (uploadError()) {
                    <div class="error-message">{{ uploadError() }}</div>
                  }
                </div>
                <div class="modal-footer">
                  <button class="btn btn-secondary" (click)="closeGradingModal()">Cancel</button>
                  <button 
                    class="btn btn-primary"
                    [disabled]="!submissionFile"
                    (click)="startGrading()">
                    🤖 Check Paper with AI
                  </button>
                </div>
              }

              <!-- Processing State -->
              @case ('uploading') {
                <div class="processing-state">
                  <div class="processing-animation">
                    <div class="spinner large"></div>
                  </div>
                  <h3>{{ gradingProgress() }}</h3>
                  <p>Please wait while we process the answer sheet...</p>
                </div>
              }
              @case ('processing') {
                <div class="processing-state">
                  <div class="processing-animation">
                    <div class="ai-animation">
                      <span>🤖</span>
                    </div>
                  </div>
                  <h3>{{ gradingProgress() }}</h3>
                  <p>The AI is analyzing the student's answers...</p>
                  <div class="processing-steps">
                    <div class="step completed">✓ Uploaded answer sheet</div>
                    <div class="step active">⏳ Comparing with answer key</div>
                    <div class="step">○ Generating feedback</div>
                  </div>
                  <div style="margin-top: 2rem;">
                    <button class="btn btn-secondary" (click)="closeGradingModal()">Run in Background</button>
                  </div>
                </div>
              }

              <!-- Result State -->
              @case ('complete') {
                <div class="result-view">
                  <div class="modal-header">
                    <h3>Grading Complete - {{ selectedStudent()?.name }}</h3>
                    <button class="btn btn-icon" (click)="closeGradingModal()">✕</button>
                  </div>
                  <div class="result-content">
                    <!-- Score Card -->
                    <div class="score-card">
                      <div class="score">
                        <div class="score-value">{{ currentResult()?.totalMarksObtained }}</div>
                        <div class="score-label">out of {{ currentResult()?.maxMarks }}</div>
                      </div>
                      <div class="score-percentage" [class]="getScoreClass()">
                        {{ getScorePercentage() | number:'1.0-0' }}%
                      </div>
                    </div>
                    @if ($any(currentResult())?.handwritingPenalty && $any(currentResult())?.handwritingPenalty > 0) {
                      <div class="handwriting-penalty">
                        ⚠️ Handwriting Penalty: -{{ $any(currentResult())?.handwritingPenalty }} Marks
                      </div>
                    }

                    <!-- Overall Summary (supports both old and new format) -->
                    @if (currentResult()?.overallSummary || $any(currentResult())?.generalFeedback) {
                      <div class="feedback-card">
                        <h4>📋 Overall Summary</h4>
                        <p>{{ currentResult()?.overallSummary || $any(currentResult())?.generalFeedback }}</p>
                      </div>
                    }

                    <!-- Strengths (Green) -->
                    @if (currentResult()?.strengthsAnalysis) {
                      <div class="feedback-card feedback-success">
                        <h4>✅ Strengths</h4>
                        <p>{{ currentResult()?.strengthsAnalysis }}</p>
                      </div>
                    }

                    <!-- Improvement Areas (Red) -->
                    @if (currentResult()?.improvementAreas) {
                      <div class="feedback-card feedback-error">
                        <h4>⚠️ Areas for Improvement</h4>
                        <p>{{ currentResult()?.improvementAreas }}</p>
                      </div>
                    }

                    <!-- Study Recommendations (Blue) -->
                    @if (currentResult()?.studyRecommendations) {
                      <div class="feedback-card feedback-info">
                        <h4>📚 Study Recommendations</h4>
                        <p>{{ currentResult()?.studyRecommendations }}</p>
                      </div>
                    }

                  </div>
                  <div class="modal-footer">
                    <button class="btn btn-secondary" (click)="regenerate()">
                      🔄 Regenerate
                    </button>
                    <button class="btn btn-secondary" (click)="downloadPDF()">
                      📄 Download PDF
                    </button>
                    <button class="btn btn-primary" (click)="closeGradingModal()">
                      Done
                    </button>
                  </div>
                </div>
              }

              <!-- Error State -->
              @case ('error') {
                <div class="error-state">
                  <div class="error-icon">❌</div>
                  <h3>Grading Failed</h3>
                  <p>{{ gradingProgress() }}</p>
                  <div class="modal-footer">
                    <button class="btn btn-secondary" (click)="closeGradingModal()">Cancel</button>
                    <button class="btn btn-primary" (click)="retryGrading()">
                      🔄 Try Again
                    </button>
                  </div>
                </div>
              }
            }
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
      color: var(--color-text-muted);
      margin-bottom: var(--space-md);

      a {
        color: var(--color-text-secondary);
        &:hover { color: var(--color-primary-light); }
      }
    }

    .header-content {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--space-lg);
    }

    .header-stats {
      display: flex;
      gap: var(--space-md);
    }

    .stat-card {
      padding: var(--space-md) var(--space-lg);
      background: var(--color-bg-base);
      border: 2px solid var(--color-border);
      text-align: center;
    }

    .stat-value {
      font-size: var(--font-size-xl);
      font-weight: 800;
      color: var(--color-text-primary);
    }

    .stat-label {
      font-size: var(--font-size-xs);
      color: var(--color-text-primary);
      font-weight: 700;
      text-transform: uppercase;
    }

    .resources-bar {
      display: flex;
      align-items: center;
      gap: var(--space-md);
      padding: var(--space-md);
      background: var(--color-bg-base);
      border: 2px solid var(--color-border);
      margin-bottom: var(--space-lg);
    }

    .resources-label {
      font-size: var(--font-size-sm);
      color: var(--color-text-primary);
      font-weight: 700;
    }

    .resource-link {
      display: flex;
      align-items: center;
      gap: var(--space-xs);
      padding: 8px 12px;
      background: var(--color-bg-hover);
      border: 2px solid var(--color-border);
      font-size: var(--font-size-sm);
      color: var(--color-text-primary);
      text-decoration: underline;

      &:hover {
        background: var(--color-text-primary);
        color: var(--color-bg-base);
      }
    }

    .student-table {
      width: 100%;
      border-collapse: collapse;

      .student-row {
        cursor: pointer;
        &.selected { background: var(--glass-bg); }
      }
      
      th, td {
        padding: var(--space-sm);
        vertical-align: middle;
      }
    }

    .table-container {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    /* Badge Fixes */
    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 8px;
      border-radius: 999px;
      font-size: var(--font-size-xs);
      font-weight: 600;
      white-space: nowrap;
      
      &.badge-pending { background: var(--color-bg-hover); color: var(--color-text-secondary); border: 1px solid var(--color-border); }
      &.badge-processing { background: rgba(59, 130, 246, 0.1); color: #3b82f6; border: 1px solid rgba(59, 130, 246, 0.3); }
      &.badge-graded { background: rgba(22, 163, 74, 0.1); color: #16a34a; border: 1px solid rgba(22, 163, 74, 0.3); }
      &.badge-error { background: rgba(220, 38, 38, 0.1); color: #dc2626; border: 1px solid rgba(220, 38, 38, 0.3); }
    }

    .btn-sm {
      padding: var(--space-xs) var(--space-md);
      font-size: var(--font-size-sm);
      min-width: 140px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
    }

    .btn-success-outline {
      border: 1px solid var(--color-success);
      color: var(--color-success);
      background: transparent;
    }
    .btn-success-outline:hover {
      background: rgba(34, 197, 94, 0.1); 
    }

    .btn-error-outline {
      border: 1px solid var(--color-error);
      color: var(--color-error);
      background: transparent;
    }
    .btn-error-outline:hover {
      background: rgba(239, 68, 68, 0.1);
    }

    .btn-white-outline {
      border: 1px solid rgba(255, 255, 255, 0.6);
      color: #ffffff;
      background: transparent;
    }
    .btn-white-outline:hover {
      border-color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
    }
    
    .btn-white-outline:disabled {
      border-color: rgba(255, 255, 255, 0.2);
      color: rgba(255, 255, 255, 0.2);
      cursor: not-allowed;
    }

    /* Grading Modal */
    .grading-overlay {
      background: rgba(0,0,0,0.95);
    }

    .grading-modal {
      background: var(--color-bg-base);
      border: 3px solid var(--color-border);
      width: 100%;
      max-width: 700px;
      max-height: 90vh;
      overflow: auto;
      animation: slideUp var(--transition-base);
    }

    .dropzone.large {
      padding: var(--space-2xl);
      border: 3px dashed var(--color-border);
      background: var(--color-bg-hover);
      margin: var(--space-lg);
      text-align: center;
      transition: all 0.2s;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;

      &:hover, &.dragover {
        border-style: solid;
        border-color: var(--color-primary-light);
        background: var(--color-bg-base);
      }
    }

    .dropzone-icon {
      font-size: 64px;
      margin-bottom: var(--space-lg);
    }

    .file-preview {
      display: flex;
      align-items: center;
      gap: var(--space-md);
      padding: var(--space-lg);
      background: var(--color-bg-base);
      border: 3px solid var(--color-border);
      margin: var(--space-lg);
    }

    .file-icon {
      font-size: 2rem;
    }

    .file-info {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    /* Processing State */
    .processing-state {
      padding: var(--space-2xl);
      text-align: center;
    }

    .processing-animation {
      margin-bottom: var(--space-xl);
    }

    .spinner.large {
      width: 64px;
      height: 64px;
      border-width: 4px;
      margin: 0 auto;
    }

    .ai-animation {
      font-size: 64px;
      animation: bounce 1s infinite;
    }

    @keyframes bounce {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-10px); }
    }

    .processing-steps {
      margin-top: var(--space-xl);
      display: flex;
      flex-direction: column;
      gap: var(--space-sm);
      text-align: left;
      max-width: 300px;
      margin-left: auto;
      margin-right: auto;
    }

    .step {
      padding: var(--space-sm);
      border-radius: var(--radius-md);
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);

      &.completed {
        color: var(--color-success);
      }

      &.active {
        color: var(--color-info);
        background: rgba(59, 130, 246, 0.1);
      }
    }

    /* Result View */
    .result-view {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .result-content {
      flex: 1;
      overflow-y: auto;
      padding: var(--space-lg);
    }

    .score-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--space-xl);
      background: linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(236, 72, 153, 0.1));
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
      margin-bottom: var(--space-lg);
    }

    .score-percentage {
      font-size: var(--font-size-3xl);
      font-weight: 700;
      
      &.excellent { color: var(--color-success); }
      &.good { color: var(--color-info); }
      &.average { color: var(--color-warning); }
      &.poor { color: var(--color-error); }
    }

    .feedback-card {
      padding: var(--space-lg);
      background: var(--color-bg-base);
      border: 2px solid var(--color-border);
      margin-bottom: var(--space-lg);

      h4 {
        margin-bottom: var(--space-sm);
        font-size: var(--font-size-md);
      }

      p {
        line-height: 1.6;
      }

      &.feedback-success {
        border-left: 4px solid #16a34a;
        background: rgba(22, 163, 74, 0.1);

        h4 {
          color: #16a34a;
        }
      }

      &.feedback-error {
        border-left: 4px solid #dc2626;
        background: rgba(220, 38, 38, 0.1);

        h4 {
          color: #dc2626;
        }
      }

      &.feedback-info {
        border-left: 4px solid #3b82f6;
        background: rgba(59, 130, 246, 0.1);

        h4 {
          color: #3b82f6;
        }
      }
    }

    .questions-section {
      h4 {
        margin-bottom: var(--space-md);
      }
    }

    .questions-list {
      display: flex;
      flex-direction: column;
      gap: var(--space-sm);
    }

    .question-item {
      padding: var(--space-md);
      background: var(--glass-bg);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      border-left-width: 4px;

      &.status-correct { border-left-color: var(--color-success); }
      &.status-partial { border-left-color: var(--color-warning); }
      &.status-incorrect { border-left-color: var(--color-error); }
    }

    .question-header {
      display: flex;
      align-items: center;
      gap: var(--space-md);
      margin-bottom: var(--space-xs);
    }

    .question-no {
      font-weight: 600;
    }

    .question-marks {
      font-size: var(--font-size-sm);
      color: var(--color-text-secondary);
    }

    .question-status {
      margin-left: auto;
      font-weight: bold;
    }

    .status-correct .question-status { color: var(--color-success); }
    .status-partial .question-status { color: var(--color-warning); }
    .status-incorrect .question-status { color: var(--color-error); }

    .question-feedback {
      font-size: var(--font-size-sm);
      color: var(--color-text-secondary);
      margin: 0;
    }

    /* Error State */
    .error-state {
      padding: var(--space-2xl);
      text-align: center;
    }

    .error-icon {
      font-size: 64px;
      margin-bottom: var(--space-lg);
    }

    .error-message {
      margin-top: var(--space-md);
      padding: var(--space-md);
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: var(--radius-md);
      color: var(--color-error);
    }

    @media (max-width: 768px) {
      .header-content {
        flex-direction: column;
      }

      .score-card {
        flex-direction: column;
        text-align: center;
        gap: var(--space-md);
      }

      .grading-modal {
        max-height: 100vh;
        height: 100vh;
        max-width: 100%;
        border: none;
        display: flex;
        flex-direction: column;
      }

      .result-view {
        display: flex;
        flex-direction: column;
        height: 100%;
      }

      .result-content {
        flex: 1;
        overflow-y: auto;
        padding: var(--space-md);
        padding-bottom: 80px;
      }

      .modal-header {
        padding: var(--space-md);
        border-bottom: 2px solid var(--color-border);
        flex-shrink: 0;

        h3 {
          font-size: var(--font-size-lg);
        }
      }

      .modal-footer {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        padding: var(--space-md);
        background: var(--color-bg-base);
        border-top: 2px solid var(--color-border);
        display: flex;
        gap: var(--space-sm);
        flex-shrink: 0;
        z-index: 100;

        .btn {
          flex: 1;
          padding: var(--space-sm) var(--space-xs);
          font-size: var(--font-size-xs);
          white-space: nowrap;
        }
      }

      .feedback-card {
        padding: var(--space-md);

        h4 {
          font-size: var(--font-size-sm);
        }

        p {
          font-size: var(--font-size-sm);
        }
      }

      .dropzone.large {
        padding: var(--space-lg);
        margin: var(--space-md);

        .dropzone-icon {
          font-size: 48px;
        }
      }
    }
    .handwriting-penalty {
        text-align: center;
        color: var(--color-error);
        font-weight: bold;
        margin-top: var(--space-sm);
        padding: var(--space-xs);
        background: rgba(220, 38, 38, 0.1);
        border-radius: var(--radius-sm);
        border: 1px solid rgba(220, 38, 38, 0.3);
    }
  `]
})
export class ExamDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private examService = inject(ExamService);
  private studentService = inject(StudentService);
  private gradingService = inject(GradingService);

  exam = signal<Exam | null>(null);
  students = signal<Student[]>([]);
  submissions = signal<Submission[]>([]);
  loading = signal(true);

  selectedStudent = signal<StudentWithSubmission | null>(null);
  showGradingModal = signal(false);
  submissionFile: File | null = null;
  dragover = false;
  uploadError = signal('');
  currentResult = signal<GradingResult | null>(null);

  gradingState = this.gradingService.gradingState;
  gradingProgress = this.gradingService.gradingProgress;

  // Real-time subscription cleanup
  private submissionUnsubscribe: (() => void) | null = null;

  studentsWithSubmissions = computed(() => {
    const subs = this.submissions();
    return this.students().map(student => {
      const submission = subs.find(s => s.student_id === student.id);
      return { ...student, submission } as StudentWithSubmission;
    });
  });

  gradedCount = computed(() => {
    return this.submissions().filter(s => s.status === 'graded').length;
  });

  averageScore = computed(() => {
    const graded = this.submissions().filter(s => s.status === 'graded' && s.marks_obtained !== null);
    if (graded.length === 0) return null;
    const sum = graded.reduce((acc, s) => acc + (s.marks_obtained || 0), 0);
    return sum / graded.length;
  });

  ngOnInit(): void {
    const examId = this.route.snapshot.paramMap.get('id');
    if (examId) {
      this.loadExamData(examId);
      this.setupRealtimeSubscription(examId);
    }
  }

  ngOnDestroy(): void {
    // Clean up real-time subscriptions
    if (this.submissionUnsubscribe) {
      this.submissionUnsubscribe();
    }
    this.gradingService.cleanupSubscriptions();
  }

  private setupRealtimeSubscription(examId: string): void {
    this.submissionUnsubscribe = this.gradingService.subscribeToExamSubmissions(
      examId,
      (updatedSubmission: Submission) => {
        // Update local submissions array with the new data
        this.submissions.update(subs => {
          const index = subs.findIndex(s => s.student_id === updatedSubmission.student_id);
          if (index >= 0) {
            subs[index] = updatedSubmission;
            return [...subs];
          }
          return [...subs, updatedSubmission];
        });

        // If this is the currently selected student, update the result
        if (this.selectedStudent()?.id === updatedSubmission.student_id) {
          if (updatedSubmission.status === 'graded' && updatedSubmission.ai_response) {
            this.currentResult.set(updatedSubmission.ai_response);
            this.gradingService.gradingState.set('complete');
            this.gradingService.gradingProgress.set('Done!');
          } else if (updatedSubmission.status === 'error') {
            this.gradingService.gradingState.set('error');
            this.gradingService.gradingProgress.set(updatedSubmission.error_message || 'Grading failed');
          }
        }
      }
    );
  }

  async loadExamData(examId: string): Promise<void> {
    try {
      const exam = await this.examService.getExamById(examId);
      if (!exam) {
        this.loading.set(false);
        return;
      }

      this.exam.set(exam);

      const [students, submissions] = await Promise.all([
        this.studentService.getStudentsByClass(exam.class_id),
        this.gradingService.getSubmissionsByExam(examId)
      ]);

      this.students.set(students);
      this.submissions.set(submissions);
    } catch (error) {
      console.error('Error loading exam data:', error);
    } finally {
      this.loading.set(false);
    }
  }

  selectStudent(student: StudentWithSubmission | null): void {
    this.selectedStudent.set(student);
  }

  openGradingModal(student: StudentWithSubmission, event: Event): void {
    event.stopPropagation();
    this.selectedStudent.set(student);
    this.submissionFile = null;
    this.uploadError.set('');
    this.gradingService.resetState();

    if (student.submission?.status === 'graded' && student.submission.ai_response) {
      this.currentResult.set(student.submission.ai_response);
      this.gradingService.gradingState.set('complete');
    }

    this.showGradingModal.set(true);
  }

  closeGradingModal(): void {
    this.showGradingModal.set(false);
    this.gradingService.resetState();
    this.currentResult.set(null);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragover = true;
  }

  async resetProcessing(student: StudentWithSubmission, event: Event): Promise<void> {
    event.stopPropagation();
    if (!this.exam()) return;

    try {
      await this.gradingService.resetSubmissionStatus(this.exam()!.id, student.id);
      // The real-time subscription will update the UI automatically
    } catch (error) {
      console.error('Failed to reset:', error);
    }
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragover = false;
    const file = event.dataTransfer?.files[0];
    if (file) {
      this.submissionFile = file;
    }
  }

  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0]) {
      this.submissionFile = input.files[0];
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  async startGrading(): Promise<void> {
    if (!this.submissionFile || !this.selectedStudent() || !this.exam()) return;

    this.uploadError.set('');

    try {
      // Queue the grading - this is now async via Edge Function
      await this.gradingService.queueGrading(
        this.exam()!.id,
        this.selectedStudent()!.id,
        this.selectedStudent()!.name,
        'Student',
        this.submissionFile
      );

      // After queueGrading completes, the Edge Function has finished
      // Fetch the updated submission to get the result
      const submission = await this.gradingService.getSubmissionForStudent(
        this.exam()!.id,
        this.selectedStudent()!.id
      );

      if (submission?.status === 'graded' && submission.ai_response) {
        this.currentResult.set(submission.ai_response);
        this.updateLocalSubmission(submission);
      } else if (submission?.status === 'error') {
        this.uploadError.set(submission.error_message || 'Grading failed');
      }

    } catch (err: unknown) {
      this.uploadError.set(err instanceof Error ? err.message : 'Grading failed');
    }
  }

  private updateLocalSubmission(submission: Submission): void {
    this.submissions.update(subs => {
      const existing = subs.findIndex(s => s.student_id === submission.student_id);
      if (existing >= 0) {
        subs[existing] = { ...subs[existing], ...submission };
        return [...subs];
      }
      return [...subs, submission];
    });
  }

  /**
   * Get the processing count for display
   */
  processingCount = computed(() => {
    return this.submissions().filter(s => s.status === 'processing').length;
  });

  retryGrading(): void {
    this.gradingService.resetState();
    this.uploadError.set('');
  }

  regenerate(): void {
    this.gradingService.resetState();
    this.currentResult.set(null);
  }

  private pdfService = inject(PdfService);

  getScorePercentage(): number {
    const result = this.currentResult();
    if (!result) return 0;
    return (result.totalMarksObtained / result.maxMarks) * 100;
  }

  getScoreClass(): string {
    const pct = this.getScorePercentage();
    if (pct >= 80) return 'excellent';
    if (pct >= 60) return 'good';
    if (pct >= 40) return 'average';
    return 'poor';
  }

  downloadPDF(): void {
    const result = this.currentResult();
    const student = this.selectedStudent();
    const exam = this.exam();

    // Dual logging: Compare PDF data vs DB data
    console.log('📄 PDF Data (currentResult):', result);
    const dbSubmission = this.submissions().find(s => s.student_id === student?.id);
    console.log('🗄️ DB Data (submission.ai_response):', dbSubmission?.ai_response);

    if (result && student && exam) {
      this.pdfService.generateReport(student, exam, result);
    }
  }
}
