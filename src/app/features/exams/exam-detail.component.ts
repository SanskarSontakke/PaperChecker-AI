import { Component, inject, signal, OnInit, OnDestroy, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ExamService } from '../../core/services/exam.service';
import { StudentService } from '../../core/services/student.service';
import { GradingService } from '../../core/services/grading.service';
import { ToastService } from '../../core/services/toast.service';
import { Exam, Student, Submission, GradingResult } from '../../core/models';
import { PdfService } from '../../core/services/pdf.service';
import { AppIcons } from '../../shared/icons';

interface StudentWithSubmission extends Student {
  submission?: Submission;
}

@Component({
  selector: 'app-exam-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, LucideAngularModule],
  template: `
    <div class="exam-detail animate-in">
      @if (loading()) {
        <div class="loading-container">
          <div class="spinner"></div>
        </div>
      } @else if (!exam()) {
        <div class="empty-state card">
          <div class="empty-icon-well alert">
            <i-lucide [img]="icons.CircleX" [size]="36" class="empty-state-icon"></i-lucide>
          </div>
          <h4>Exam not found</h4>
          <a routerLink="/dashboard" class="btn btn-primary">Back to Dashboard</a>
        </div>
      } @else {
        <!-- Header -->
        <header class="page-header">
          <div class="breadcrumb">
            <a routerLink="/dashboard">Dashboard</a>
            <i-lucide [img]="icons.ChevronRight" [size]="12" class="breadcrumb-separator"></i-lucide>
            <a [routerLink]="['/class', exam()?.class_id]">Class</a>
            <i-lucide [img]="icons.ChevronRight" [size]="12" class="breadcrumb-separator"></i-lucide>
            <span class="active-crumb">{{ exam()?.name }}</span>
          </div>
          <div class="header-content">
            <div>
              <h1>{{ exam()?.name }}</h1>
              <p class="subtitle">{{ exam()?.date | date:'longDate' }} • {{ exam()?.total_marks }} marks</p>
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

        <!-- Exam Assets Files Widget -->
        <div class="assets-section card">
          <h4><i-lucide [img]="icons.ClipboardList" [size]="16" style="vertical-align: text-top; margin-right: 6px;"></i-lucide>Exam Resources</h4>
          <div class="assets-grid">
            <div class="asset-tile">
              <div class="asset-info">
                <i-lucide [img]="icons.FileText" [size]="18" class="asset-icon"></i-lucide>
                <span>Question Paper</span>
              </div>
              <div class="asset-action">
                @if (exam()!.question_paper_url) {
                  <button class="btn btn-secondary" (click)="viewPdf(exam()!.question_paper_url!)">
                    <i-lucide [img]="icons.FileText" [size]="14"></i-lucide>
                    <span>View PDF</span>
                  </button>
                } @else {
                  <button class="btn btn-secondary btn-icon" (click)="qpUpload.click()" title="Upload Question Paper">
                    <i-lucide [img]="icons.Upload" [size]="14"></i-lucide>
                  </button>
                  <input #qpUpload type="file" accept=".pdf" (change)="uploadExamFile($event, 'qp')" style="display: none;">
                }
              </div>
            </div>

            <div class="asset-tile">
              <div class="asset-info">
                <i-lucide [img]="icons.ClipboardList" [size]="18" class="asset-icon"></i-lucide>
                <span>Model Answer Key</span>
              </div>
              <div class="asset-action">
                @if (exam()!.answer_key_url) {
                  <button class="btn btn-secondary" (click)="viewPdf(exam()!.answer_key_url!)">
                    <i-lucide [img]="icons.FileText" [size]="14"></i-lucide>
                    <span>View PDF</span>
                  </button>
                } @else {
                  <button class="btn btn-secondary btn-icon" (click)="akUpload.click()" title="Upload Answer Key">
                    <i-lucide [img]="icons.Upload" [size]="14"></i-lucide>
                  </button>
                  <input #akUpload type="file" accept=".pdf" (change)="uploadExamFile($event, 'ak')" style="display: none;">
                }
              </div>
            </div>
          </div>
        </div>

        <!-- Student List -->
        <div class="card students-list-card">
          <div class="table-container">
            <table class="table student-table">
              <thead>
                <tr>
                  <th style="width: 100px;">Roll No</th>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Marks</th>
                  <th style="width: 140px; text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (student of studentsWithSubmissions(); track student.id) {
                  <tr 
                    class="student-row"
                    [class.selected]="selectedStudent()?.id === student.id"
                    (click)="selectStudent(student)">
                    <td class="roll-no">{{ student.roll_number }}</td>
                    <td class="student-name">{{ student.name }}</td>
                    <td>
                      @switch (student.submission?.status) {
                        @case ('pending') {
                          <span class="badge badge-pending"><i-lucide [img]="icons.Circle" [size]="10"></i-lucide> Pending</span>
                        }
                        @case ('processing') {
                          <span class="badge badge-processing"><i-lucide [img]="icons.LoaderCircle" [size]="10" class="spin-icon"></i-lucide> Processing</span>
                        }
                        @case ('graded') {
                          <span class="badge badge-graded"><i-lucide [img]="icons.CircleCheck" [size]="10"></i-lucide> Graded</span>
                        }
                        @case ('error') {
                          <span class="badge badge-error"><i-lucide [img]="icons.CircleAlert" [size]="10"></i-lucide> Error</span>
                        }
                        @default {
                          <span class="badge badge-pending"><i-lucide [img]="icons.Circle" [size]="10"></i-lucide> Pending</span>
                        }
                      }
                    </td>
                    <td>
                      @if (student.submission?.status === 'graded') {
                        <strong>{{ student.submission?.marks_obtained }}</strong> / {{ exam()?.total_marks }}
                      } @else {
                        <span class="text-muted">-</span>
                      }
                    </td>
                    <td class="actions-cell">
                      <button 
                        class="btn btn-sm"
                        [class.btn-primary]="!student.submission?.status || student.submission?.status === 'pending'"
                        [class.btn-secondary]="student.submission?.status === 'graded' || student.submission?.status === 'error' || student.submission?.status === 'processing'"
                        (click)="student.submission?.status === 'processing' 
                          ? resetProcessing(student, $event) 
                          : openGradingModal(student, $event)">
                        @if (student.submission?.status === 'graded') {
                          <span>View Result</span>
                        } @else if (student.submission?.status === 'error') {
                          <span>Retry</span>
                        } @else if (student.submission?.status === 'processing') {
                          <span>Cancel</span>
                        } @else {
                          <span>Grade Paper</span>
                        }
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (students().length === 0) {
            <div class="empty-state" style="padding: var(--space-xl) 0;">
              <div class="empty-icon-well">
                <i-lucide [img]="icons.Users" [size]="36" class="empty-state-icon"></i-lucide>
              </div>
              <h4>No students in this class</h4>
              <p>Add students to the class first before grading</p>
            </div>
          }
        </div>
      }

      <!-- Grading Modal (Redesigned) -->
      @if (showGradingModal()) {
        <div class="modal-overlay grading-overlay" (click)="closeGradingModal()">
          <div class="grading-modal" (click)="$event.stopPropagation()">
            @switch (gradingState()) {
              <!-- Upload State -->
              @case ('idle') {
                <div class="modal-header">
                  <h3>Grade Paper - {{ selectedStudent()?.name }}</h3>
                  <button class="btn btn-icon" (click)="closeGradingModal()"><i-lucide [img]="icons.X" [size]="16"></i-lucide></button>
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
                      <div class="file-preview" (click)="$event.stopPropagation()">
                        <i-lucide [img]="icons.FileText" [size]="24" class="file-icon"></i-lucide>
                        <div class="file-info">
                          <strong>{{ submissionFile.name }}</strong>
                          <small>{{ formatFileSize(submissionFile.size) }}</small>
                        </div>
                        <button class="btn btn-icon" (click)="submissionFile = null" style="padding: 4px;"><i-lucide [img]="icons.X" [size]="14"></i-lucide></button>
                      </div>
                    } @else {
                      <i-lucide [img]="icons.Upload" [size]="36" class="dropzone-icon"></i-lucide>
                      <h4>Upload Student Answer Sheet</h4>
                      <p>Drop the student's answer sheet here or click to browse</p>
                      <small>Supports PDF or Images</small>
                    }
                  </div>
                  @if (uploadError()) {
                    <div class="error-message">
                      <i-lucide [img]="icons.CircleAlert" [size]="14"></i-lucide>
                      <span>{{ uploadError() }}</span>
                    </div>
                  }
                </div>
                <div class="modal-footer">
                  <button class="btn btn-secondary" (click)="closeGradingModal()">Cancel</button>
                  <button
                    class="btn btn-primary"
                    [disabled]="!submissionFile"
                    (click)="startGrading()">
                    <i-lucide [img]="icons.Bot" [size]="14"></i-lucide> 
                    <span>Check Paper with AI</span>
                  </button>
                </div>
              }

              <!-- Uploading State -->
              @case ('uploading') {
                <div class="processing-state">
                  <div class="processing-animation">
                    <div class="spinner large"></div>
                  </div>
                  <h3>{{ gradingProgress() }}</h3>
                  <p>Please wait while we transfer the answer sheet to secure storage...</p>
                </div>
              }

              <!-- Processing State -->
              @case ('processing') {
                <div class="processing-state">
                  <div class="processing-animation">
                    <div class="ai-animation">
                      <i-lucide [img]="icons.Bot" [size]="48" class="pulse-bot"></i-lucide>
                    </div>
                  </div>
                  <h3>{{ gradingProgress() }}</h3>
                  <p>Our Gemini AI model is currently evaluating the student's answers...</p>
                  <div class="processing-steps">
                    <div class="step completed"><i-lucide [img]="icons.Check" [size]="12"></i-lucide> Uploaded answer sheet</div>
                    <div class="step active"><i-lucide [img]="icons.LoaderCircle" [size]="12" class="spin-icon"></i-lucide> Evaluating and comparing keys</div>
                    <div class="step"><i-lucide [img]="icons.Circle" [size]="12"></i-lucide> Generating marks and feedback</div>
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
                    <button class="btn btn-icon" (click)="closeGradingModal()"><i-lucide [img]="icons.X" [size]="16"></i-lucide></button>
                  </div>
                  <div class="result-content">
                    <!-- Circular Score Progress Ring (Apple Health style) -->
                    <div class="progress-ring-card">
                      <div class="progress-ring-container">
                        <svg class="progress-ring" width="120" height="120">
                          <!-- Track Circle -->
                          <circle
                            class="progress-ring-track"
                            stroke="rgba(255, 255, 255, 0.05)"
                            stroke-width="8"
                            fill="transparent"
                            r="50"
                            cx="60"
                            cy="60"
                          />
                          <!-- Progress Circle -->
                          <circle
                            class="progress-ring-circle"
                            [attr.stroke]="getScoreColor()"
                            stroke-width="8"
                            fill="transparent"
                            r="50"
                            cx="60"
                            cy="60"
                            stroke-dasharray="314.16"
                            [attr.stroke-dashoffset]="314.16 * (1 - getScorePercentage() / 100)"
                            stroke-linecap="round"
                          />
                        </svg>
                        <div class="progress-ring-label">
                          <span class="score-value">{{ currentResult()?.totalMarksObtained }}</span>
                          <span class="score-divider">/</span>
                          <span class="score-total">{{ currentResult()?.maxMarks }}</span>
                        </div>
                      </div>
                      <div class="score-description">
                        <span class="score-percentage" [class]="getScoreClass()">
                          {{ getScorePercentage() | number:'1.0-0' }}%
                        </span>
                        <span class="score-grade-text">
                          @if (getScorePercentage() >= 80) { Excellent }
                          @else if (getScorePercentage() >= 60) { Good }
                          @else if (getScorePercentage() >= 40) { Average }
                          @else { Poor }
                        </span>
                      </div>
                    </div>

                    @if ($any(currentResult())?.handwritingPenalty && $any(currentResult())?.handwritingPenalty > 0) {
                      <div class="handwriting-penalty">
                        <i-lucide [img]="icons.TriangleAlert" [size]="14"></i-lucide>
                        <span>Handwriting Penalty: -{{ $any(currentResult())?.handwritingPenalty }} Marks</span>
                      </div>
                    }

                    <!-- Overall Summary -->
                    @if (currentResult()?.overallSummary || $any(currentResult())?.generalFeedback) {
                      <div class="feedback-card">
                        <h4><i-lucide [img]="icons.ClipboardList" [size]="16" style="vertical-align: text-top; margin-right: 4px;"></i-lucide> Overall Summary</h4>
                        <p>{{ currentResult()?.overallSummary || $any(currentResult())?.generalFeedback }}</p>
                      </div>
                    }

                    <!-- Strengths (Green) -->
                    @if (currentResult()?.strengthsAnalysis) {
                      <div class="feedback-card feedback-success">
                        <h4><i-lucide [img]="icons.CircleCheck" [size]="16" style="vertical-align: text-top; margin-right: 4px;"></i-lucide> Strengths</h4>
                        <p>{{ currentResult()?.strengthsAnalysis }}</p>
                      </div>
                    }

                    <!-- Improvement Areas (Red) -->
                    @if (currentResult()?.improvementAreas) {
                      <div class="feedback-card feedback-error">
                        <h4><i-lucide [img]="icons.TriangleAlert" [size]="16" style="vertical-align: text-top; margin-right: 4px;"></i-lucide> Areas for Improvement</h4>
                        <p>{{ currentResult()?.improvementAreas }}</p>
                      </div>
                    }

                    <!-- Study Recommendations (Blue) -->
                    @if (currentResult()?.studyRecommendations) {
                      <div class="feedback-card feedback-info">
                        <h4><i-lucide [img]="icons.BookOpen" [size]="16" style="vertical-align: text-top; margin-right: 4px;"></i-lucide> Study Recommendations</h4>
                        <p>{{ currentResult()?.studyRecommendations }}</p>
                      </div>
                    }
                  </div>
                  <div class="modal-footer">
                    <button class="btn btn-secondary" (click)="regenerate()">
                      <i-lucide [img]="icons.RefreshCw" [size]="14"></i-lucide> 
                      <span>Re-Grade</span>
                    </button>
                    <button class="btn btn-secondary" (click)="downloadPDF()">
                      <i-lucide [img]="icons.FileDown" [size]="14"></i-lucide> 
                      <span>Download PDF Report</span>
                    </button>
                    <button class="btn btn-primary" (click)="closeGradingModal()">
                      <span>Done</span>
                    </button>
                  </div>
                </div>
              }

              <!-- Error State -->
              @case ('error') {
                <div class="error-state">
                  <i-lucide [img]="icons.CircleX" [size]="48" class="error-icon"></i-lucide>
                  <h3>Grading Failed</h3>
                  <p>{{ gradingProgress() }}</p>
                  <div class="modal-footer">
                    <button class="btn btn-secondary" (click)="closeGradingModal()">Cancel</button>
                    <button class="btn btn-primary" (click)="retryGrading()">
                      <i-lucide [img]="icons.RefreshCw" [size]="14"></i-lucide> 
                      <span>Try Again</span>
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
    .exam-detail {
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
        &:hover { color: var(--color-primary); }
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
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--space-lg);
      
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

    .header-stats {
      display: flex;
      gap: var(--space-md);
    }

    .stat-card {
      padding: var(--space-sm) var(--space-lg);
      background: var(--color-bg-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      text-align: center;
      min-width: 100px;
    }

    .stat-value {
      font-size: var(--font-size-xl);
      font-weight: 700;
      color: var(--color-text-primary);
    }

    .stat-label {
      font-size: 0.65rem;
      color: var(--color-text-muted);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    /* Resources widget */
    .assets-section {
      margin-bottom: var(--space-lg);
      padding: var(--space-md) var(--space-lg);
      
      h4 {
        margin-bottom: var(--space-md);
        font-size: var(--font-size-sm);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--color-text-secondary);
      }
    }

    .assets-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--space-md);
    }

    .asset-tile {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background-color: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

    .asset-info {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      font-size: var(--font-size-sm);
      font-weight: 600;
      color: var(--color-text-primary);
    }

    .asset-icon {
      color: var(--color-primary);
    }

    .asset-action {
      display: flex;
      align-items: center;
    }

    /* Student rows modifications */
    .student-table {
      .student-row {
        cursor: pointer;
        transition: background-color var(--transition-fast);
        
        &.selected {
          background-color: rgba(255, 255, 255, 0.04);
        }
      }
      
      .roll-no {
        font-weight: 600;
        color: var(--color-text-secondary);
      }
      
      .student-name {
        font-weight: 600;
        color: var(--color-text-primary);
      }
    }

    .actions-cell {
      display: flex;
      justify-content: flex-end;
      align-items: center;
    }

    .spin-icon {
      animation: spin 1s linear infinite;
    }

    .btn-sm {
      padding: 6px 14px;
      font-size: var(--font-size-xs);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-radius: var(--radius-sm);
    }

    /* Redesigned Grading modal complete details */
    .grading-modal {
      background: var(--color-bg-surface-2);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-2xl);
      box-shadow: var(--shadow-modal);
      width: 100%;
      max-width: 640px;
      max-height: 85vh;
      overflow: hidden;
      animation: slideUp var(--transition-slow) var(--ease-spring);
      display: flex;
      flex-direction: column;
    }

    .dropzone.large {
      padding: var(--space-2xl) var(--space-lg);
      margin: 0;
      box-sizing: border-box;
      min-height: 200px;
    }

    .file-preview {
      margin: 0;
    }

    .file-icon {
      color: var(--color-primary);
    }

    .file-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      text-align: left;
      
      strong {
        font-size: var(--font-size-sm);
        color: var(--color-text-primary);
      }
      
      small {
        font-size: var(--font-size-xs);
        color: var(--color-text-muted);
      }
    }

    /* Processing view design */
    .processing-state {
      padding: var(--space-2xl) var(--space-lg);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-sm);
      
      h3 {
        font-size: var(--font-size-lg);
        margin: var(--space-sm) 0 0;
      }
      
      p {
        color: var(--color-text-secondary);
        font-size: var(--font-size-sm);
        max-width: 320px;
        margin: 0;
      }
    }

    .processing-animation {
      margin-bottom: var(--space-sm);
    }

    .spinner.large {
      width: 48px;
      height: 48px;
      border-width: 3px;
    }

    .ai-animation {
      color: var(--color-primary);
    }
    
    .pulse-bot {
      animation: bounce 1.5s infinite var(--ease-spring);
    }
    
    @keyframes bounce {
      0%, 100% { transform: translateY(0) scale(1); }
      50% { transform: translateY(-8px) scale(1.05); }
    }

    .processing-steps {
      margin-top: var(--space-lg);
      display: flex;
      flex-direction: column;
      gap: 4px;
      text-align: left;
      width: 100%;
      max-width: 280px;
    }

    .step {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      padding: var(--space-sm);
      border-radius: var(--radius-sm);
      font-size: var(--font-size-sm);
      color: var(--color-text-muted);
      font-weight: 500;

      &.completed {
        color: var(--color-success);
      }

      &.active {
        color: var(--color-primary-light);
        background: var(--color-primary-bg);
      }
    }

    /* Score circular progress ring */
    .progress-ring-card {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-xl);
      padding: var(--space-lg) var(--space-xl);
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-xl);
      margin-bottom: var(--space-lg);
    }

    .progress-ring-container {
      position: relative;
      width: 120px;
      height: 120px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .progress-ring {
      transform: rotate(-90deg);
      transform-origin: 50% 50%;
    }

    .progress-ring-circle {
      transition: stroke-dashoffset 0.6s var(--ease-spring);
    }

    .progress-ring-label {
      position: absolute;
      display: flex;
      align-items: baseline;
      gap: 2px;
      font-weight: 700;
      color: var(--color-text-primary);
    }

    .score-value {
      font-size: var(--font-size-2xl);
    }

    .score-divider {
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      margin: 0 1px;
    }

    .score-total {
      color: var(--color-text-secondary);
      font-size: var(--font-size-sm);
    }

    .score-description {
      display: flex;
      flex-direction: column;
      gap: var(--space-xs);
      
      .score-percentage {
        font-size: var(--font-size-2xl);
        font-weight: 800;
        letter-spacing: -0.02em;
        line-height: 1;
        
        &.excellent { color: var(--color-success); }
        &.good { color: var(--color-primary-light); }
        &.average { color: var(--color-warning); }
        &.poor { color: var(--color-error); }
      }
      
      .score-grade-text {
        font-size: var(--font-size-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--color-text-muted);
      }
    }

    .feedback-card {
      padding: var(--space-lg);
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      margin-bottom: var(--space-md);

      h4 {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
        margin-bottom: var(--space-sm);
        font-size: var(--font-size-sm);
        font-weight: 700;
        color: var(--color-text-primary);
      }

      p {
        line-height: 1.5;
        font-size: var(--font-size-sm);
        margin: 0;
        color: var(--color-text-secondary);
      }

      &.feedback-success {
        border-left: 4px solid var(--color-success);
        background: var(--color-success-bg);
        border-color: rgba(48, 209, 88, 0.15) rgba(48, 209, 88, 0.15) rgba(48, 209, 88, 0.15) var(--color-success);

        h4 {
          color: var(--color-success);
        }
      }

      &.feedback-error {
        border-left: 4px solid var(--color-error);
        background: var(--color-error-bg);
        border-color: rgba(255, 69, 58, 0.15) rgba(255, 69, 58, 0.15) rgba(255, 69, 58, 0.15) var(--color-error);

        h4 {
          color: var(--color-error);
        }
      }

      &.feedback-info {
        border-left: 4px solid var(--color-primary);
        background: var(--color-primary-bg);
        border-color: rgba(10, 132, 255, 0.15) rgba(10, 132, 255, 0.15) rgba(10, 132, 255, 0.15) var(--color-primary);

        h4 {
          color: var(--color-primary-light);
        }
      }
    }

    .handwriting-penalty {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-xs);
      text-align: center;
      color: var(--color-error);
      font-weight: 600;
      margin-bottom: var(--space-lg);
      padding: var(--space-sm);
      background: var(--color-error-bg);
      border-radius: var(--radius-md);
      border: 1px solid rgba(255, 69, 58, 0.2);
      font-size: var(--font-size-sm);
    }

    .error-icon {
      color: var(--color-error);
      margin-bottom: var(--space-sm);
    }

    .error-state {
      padding: var(--space-xl) var(--space-lg);
      text-align: center;
      
      h3 {
        font-size: var(--font-size-lg);
      }
      
      p {
        color: var(--color-text-secondary);
        font-size: var(--font-size-sm);
        margin-bottom: var(--space-lg);
      }
    }

    @media (max-width: 768px) {
      .assets-grid {
        grid-template-columns: 1fr;
      }
      
      .header-content {
        flex-direction: column;
        gap: var(--space-sm);
      }

      .progress-ring-card {
        flex-direction: column;
        gap: var(--space-md);
        text-align: center;
      }
    }
  `]
})
export class ExamDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private examService = inject(ExamService);
  private studentService = inject(StudentService);
  private gradingService = inject(GradingService);
  private toastService = inject(ToastService);

  readonly icons = AppIcons;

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
            
            // Notify grading completion via toast
            const stud = this.students().find(s => s.id === updatedSubmission.student_id);
            if (stud) {
              this.toastService.showSuccess(`Grading for ${stud.name} is complete!`);
            }
          } else if (updatedSubmission.status === 'error') {
            this.gradingService.gradingState.set('error');
            this.gradingService.gradingProgress.set(updatedSubmission.error_message || 'Grading failed');
            this.toastService.showError(`Grading failed: ${updatedSubmission.error_message || 'Unknown error'}`);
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
      this.toastService.showInfo('Submission status reset.');
    } catch (error) {
      console.error('Failed to reset:', error);
      this.toastService.showError('Failed to reset status.');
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

  async uploadExamFile(event: Event, type: 'qp' | 'ak'): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.exam()) return;

    try {
      this.toastService.showInfo(`Uploading ${type === 'qp' ? 'Question Paper' : 'Answer Key'}...`);
      if (type === 'qp') {
        await this.examService.uploadQuestionPaper(this.exam()!.id, file);
      } else {
        await this.examService.uploadAnswerKey(this.exam()!.id, file);
      }
      
      this.toastService.showSuccess(`${type === 'qp' ? 'Question Paper' : 'Answer Key'} uploaded successfully!`);
      // Reload exam data
      const exam = await this.examService.getExamById(this.exam()!.id);
      this.exam.set(exam);
    } catch (error) {
      console.error('Error uploading asset file:', error);
      this.toastService.showError('Upload failed.');
    }
  }

  async startGrading(): Promise<void> {
    if (!this.submissionFile || !this.selectedStudent() || !this.exam()) return;

    this.uploadError.set('');

    try {
      this.toastService.showInfo(`Starting AI grading for ${this.selectedStudent()!.name}...`);
      await this.gradingService.queueGrading(
        this.exam()!.id,
        this.selectedStudent()!.id,
        this.selectedStudent()!.name,
        'Student',
        this.submissionFile
      );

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
      this.toastService.showError('AI grading failed to start.');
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

  getScoreColor(): string {
    const pct = this.getScorePercentage();
    if (pct >= 80) return 'var(--color-success)';
    if (pct >= 60) return 'var(--color-primary)';
    if (pct >= 40) return 'var(--color-warning)';
    return 'var(--color-error)';
  }

  viewPdf(url: string): void {
    window.open(url, '_blank');
  }

  downloadPDF(): void {
    const result = this.currentResult();
    const student = this.selectedStudent();
    const exam = this.exam();

    console.log('📄 PDF Data (currentResult):', result);
    const dbSubmission = this.submissions().find(s => s.student_id === student?.id);
    console.log('🗄️ DB Data (submission.ai_response):', dbSubmission?.ai_response);

    if (result && student && exam) {
      this.toastService.showInfo('Generating report PDF...');
      this.pdfService.generateReport(student, exam, result);
      this.toastService.showSuccess('Report PDF downloaded!');
    }
  }
}
