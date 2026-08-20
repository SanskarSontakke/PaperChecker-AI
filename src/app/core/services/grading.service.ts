import { Injectable, inject, signal, computed } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ExamService } from './exam.service';
import { Submission, GradingResult } from '../models';
import { RealtimeChannel } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

export type GradingState = 'idle' | 'uploading' | 'processing' | 'complete' | 'error';

/**
 * Service responsible for handling the grading lifecycle.
 * Manages file uploads, invoking the AI grading Edge Function,
 * and listening for real-time status updates.
 */
@Injectable({
    providedIn: 'root'
})
export class GradingService {
    private supabase = inject(SupabaseService);
    private examService = inject(ExamService);

    // Rate limiting (for queuing submissions)
    private requestCount = signal(0);
    private lastResetTime = signal(Date.now());
    private readonly RATE_LIMIT = 10;
    private readonly RATE_WINDOW_MS = 60000;

    // State signals
    /** Current state of the grading process */
    gradingState = signal<GradingState>('idle');
    /** Human-readable progress message */
    gradingProgress = signal<string>('');

    // Active subscriptions
    private activeChannels: Map<string, RealtimeChannel> = new Map();

    /**
     * Fetches all submissions for a given exam.
     * @param examId The ID of the exam
     */
    async getSubmissionsByExam(examId: string): Promise<Submission[]> {
        const { data, error } = await this.supabase.client
            .from('submissions')
            .select('*')
            .eq('exam_id', examId);
        if (error) throw error;
        return (data || []) as Submission[];
    }

    /**
     * Fetches a specific submission for a student and exam.
     * @param examId The ID of the exam
     * @param studentId The ID of the student
     */
    async getSubmissionForStudent(examId: string, studentId: string): Promise<Submission | null> {
        const { data, error } = await this.supabase.client
            .from('submissions')
            .select('*')
            .eq('exam_id', examId)
            .eq('student_id', studentId)
            .single();
        if (error && error.code !== 'PGRST116') throw error;
        return data as Submission | null;
    }

    /**
     * Internal rate limiter check.
     * Resets the counter if the time window has passed.
     */
    private checkRateLimit(): boolean {
        const now = Date.now();
        if (now - this.lastResetTime() > this.RATE_WINDOW_MS) {
            this.requestCount.set(0);
            this.lastResetTime.set(now);
        }
        if (this.requestCount() >= this.RATE_LIMIT) return false;
        this.requestCount.update(c => c + 1);
        return true;
    }

    /**
     * Queue a submission for grading via Edge Function.
     * This is non-blocking - the grading happens in the background.
     *
     * 1. Checks rate limit.
     * 2. Uploads the file to Supabase Storage.
     * 3. Creates a 'processing' submission record.
     * 4. Invokes the 'grade-submission' Edge Function.
     *
     * @param examId ID of the exam
     * @param studentId ID of the student
     * @param studentName Name of the student (for AI context)
     * @param className Name of the class (for AI context)
     * @param submissionFile The PDF file to grade
     */
    async queueGrading(
        examId: string,
        studentId: string,
        studentName: string,
        className: string,
        submissionFile: File
    ): Promise<void> {
        if (!this.checkRateLimit()) {
            throw new Error('Rate limit exceeded. Please wait a minute.');
        }

        try {
            this.gradingState.set('uploading');
            this.gradingProgress.set('Uploading answer sheet...');

            // Upload file to Supabase Storage
            const path = `submissions/${examId}/${studentId}/${submissionFile.name}`;
            const { error: uploadError } = await this.supabase.client.storage
                .from('exam-files')
                .upload(path, submissionFile, { upsert: true });
            if (uploadError) throw uploadError;

            // Create/Update submission record with 'processing' status.
            // submission_url stores the storage path (bucket is private; the edge
            // function downloads it directly via the service-role client).
            await this.supabase.client
                .from('submissions')
                .upsert({
                    exam_id: examId,
                    student_id: studentId,
                    submission_url: path,
                    status: 'processing',
                    error_message: null
                }, { onConflict: 'exam_id,student_id' });

            this.gradingState.set('processing');
            this.gradingProgress.set('AI is grading in the background...');

            const { data: { session } } = await this.supabase.client.auth.getSession();
            console.log('🔑 [DEBUG] Supabase Session:', session);
            console.log('🔑 [DEBUG] User access token:', session?.access_token ? `${session.access_token.substring(0, 15)}...` : 'NULL');
            
            const headers: Record<string, string> = {
                'apikey': environment.supabase.anonKey
            };
            if (session?.access_token) {
                headers['Authorization'] = `Bearer ${session.access_token}`;
            }
            console.log('🔑 [DEBUG] Headers to send:', headers);

            // Invoke Edge Function (fire-and-forget style, but we wait for acknowledgment)
            const { data, error: functionError } = await this.supabase.client.functions.invoke(
                'grade-submission',
                {
                    headers,
                    body: {
                        exam_id: examId,
                        student_id: studentId,
                        student_name: studentName,
                        submission_path: path
                    }
                }
            );

            console.log('🤖 AI Grading Response Raw:', data); // DEBUG: Log raw AI response
            if (data?.data) {
                console.log('🤖 AI Grading Response Content:', data.data);
            }

            if (functionError) {
                console.error('Edge function error:', functionError);

                await this.supabase.client
                    .from('submissions')
                    .update({
                        status: 'error',
                        error_message: functionError.message || 'Failed to start grading'
                    })
                    .eq('exam_id', examId)
                    .eq('student_id', studentId);
                throw new Error(functionError.message || 'Failed to start grading');
            }

            // Handle application-level errors returned with 200 OK
            if (data && !data.success) {
                const appError = data.error || 'Unknown grading error';
                console.error('Grading Application Error:', appError);

                await this.supabase.client
                    .from('submissions')
                    .update({
                        status: 'error',
                        error_message: appError
                    })
                    .eq('exam_id', examId)
                    .eq('student_id', studentId);

                throw new Error(appError);
            }

            // Grading is now complete
            const submission = await this.getSubmissionForStudent(examId, studentId);
            if (submission?.status === 'graded') {
                this.gradingState.set('complete');
                this.gradingProgress.set('Done!');
            } else if (submission?.status === 'error') {
                this.gradingState.set('error');
                this.gradingProgress.set(submission.error_message || 'Grading failed');
            }

        } catch (error: any) {
            console.error('Grading Error full:', error); // Detailed log
            this.gradingState.set('error');
            this.gradingProgress.set(error.message || 'Grading failed');
            throw error;
        }
    }

    /**
     * Subscribe to real-time updates for a specific submission.
     * Used to update the UI when grading completes.
     * Returns a cleanup function to unsubscribe.
     * @param examId Exam ID
     * @param studentId Student ID
     * @param onUpdate Callback function when an update occurs
     */
    subscribeToSubmission(
        examId: string,
        studentId: string,
        onUpdate: (submission: Submission) => void
    ): () => void {
        const channelKey = `${examId}-${studentId}`;

        // Clean up existing subscription if any
        this.unsubscribeFromSubmission(examId, studentId);

        const channel = this.supabase.client
            .channel(`submission-${channelKey}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'submissions',
                    filter: `exam_id=eq.${examId}`
                },
                (payload) => {
                    const submission = payload.new as Submission;
                    if (submission.student_id === studentId) {
                        onUpdate(submission);
                    }
                }
            )
            .subscribe();

        this.activeChannels.set(channelKey, channel);

        return () => this.unsubscribeFromSubmission(examId, studentId);
    }

    /**
     * Unsubscribe from a specific submission's updates.
     */
    unsubscribeFromSubmission(examId: string, studentId: string): void {
        const channelKey = `${examId}-${studentId}`;
        const channel = this.activeChannels.get(channelKey);
        if (channel) {
            this.supabase.client.removeChannel(channel);
            this.activeChannels.delete(channelKey);
        }
    }

    /**
     * Subscribe to all submission updates for an exam.
     * Useful for showing live status in the student list (e.g., class dashboard).
     */
    subscribeToExamSubmissions(
        examId: string,
        onUpdate: (submission: Submission) => void
    ): () => void {
        const channelKey = `exam-${examId}`;

        // Clean up existing subscription if any
        const existingChannel = this.activeChannels.get(channelKey);
        if (existingChannel) {
            this.supabase.client.removeChannel(existingChannel);
        }

        const channel = this.supabase.client
            .channel(`exam-submissions-${examId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'submissions',
                    filter: `exam_id=eq.${examId}`
                },
                (payload) => {
                    onUpdate(payload.new as Submission);
                }
            )
            .subscribe();

        this.activeChannels.set(channelKey, channel);

        return () => {
            const ch = this.activeChannels.get(channelKey);
            if (ch) {
                this.supabase.client.removeChannel(ch);
                this.activeChannels.delete(channelKey);
            }
        };
    }

    /**
     * Poll for submission status (fallback if realtime doesn't work).
     * @deprecated Realtime subscriptions are preferred.
     */
    async pollSubmissionStatus(
        examId: string,
        studentId: string,
        intervalMs: number = 2000,
        maxAttempts: number = 60
    ): Promise<Submission> {
        for (let i = 0; i < maxAttempts; i++) {
            const submission = await this.getSubmissionForStudent(examId, studentId);

            if (submission && (submission.status === 'graded' || submission.status === 'error')) {
                return submission;
            }

            await new Promise(resolve => setTimeout(resolve, intervalMs));
        }

        throw new Error('Grading timed out');
    }

    /**
     * Helper to extract the AI grading result from a submission object.
     */
    getResultFromSubmission(submission: Submission): GradingResult | null {
        return submission.ai_response;
    }

    /**
     * Resets the local grading state signals to 'idle'.
     */
    resetState(): void {
        this.gradingState.set('idle');
        this.gradingProgress.set('');
    }

    /**
     * Clean up all active subscriptions.
     * Should be called when the component is destroyed.
     */
    cleanupSubscriptions(): void {
        this.activeChannels.forEach((channel) => {
            this.supabase.client.removeChannel(channel);
        });
        this.activeChannels.clear();
    }

    /**
     * Resets a submission to 'pending' state, clearing previous results.
     * Useful for re-grading.
     */
    async resetSubmissionStatus(examId: string, studentId: string): Promise<void> {
        try {
            const { error } = await this.supabase.client
                .from('submissions')
                .update({
                    status: 'pending',
                    error_message: null,
                    ai_response: null,
                    marks_obtained: null
                })
                .eq('exam_id', examId)
                .eq('student_id', studentId);

            if (error) throw error;
        } catch (error) {
            console.error('Error resetting submission:', error);
            throw error;
        }
    }
}
