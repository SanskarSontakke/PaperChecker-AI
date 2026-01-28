import { Injectable, inject, signal, computed } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ExamService } from './exam.service';
import { Submission, GradingResult } from '../models';
import { RealtimeChannel } from '@supabase/supabase-js';

export type GradingState = 'idle' | 'uploading' | 'processing' | 'complete' | 'error';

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
    gradingState = signal<GradingState>('idle');
    gradingProgress = signal<string>('');

    // Active subscriptions
    private activeChannels: Map<string, RealtimeChannel> = new Map();

    async getSubmissionsByExam(examId: string): Promise<Submission[]> {
        const { data, error } = await this.supabase.client
            .from('submissions')
            .select('*')
            .eq('exam_id', examId);
        if (error) throw error;
        return (data || []) as Submission[];
    }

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

            const { data: { publicUrl: submissionUrl } } = this.supabase.client.storage
                .from('exam-files')
                .getPublicUrl(path);

            // Create/Update submission record with 'processing' status
            await this.supabase.client
                .from('submissions')
                .upsert({
                    exam_id: examId,
                    student_id: studentId,
                    submission_url: submissionUrl,
                    status: 'processing',
                    error_message: null
                }, { onConflict: 'exam_id,student_id' });

            this.gradingState.set('processing');
            this.gradingProgress.set('AI is grading in the background...');

            // Invoke Edge Function (fire-and-forget style, but we wait for acknowledgment)
            const { data, error: functionError } = await this.supabase.client.functions.invoke(
                'grade-submission',
                {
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
                console.error('Edge function error details:', JSON.stringify(functionError, null, 2));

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
     * Returns a cleanup function to unsubscribe.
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
     * Useful for showing live status in the student list.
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
     * Get the grading result from a submission.
     */
    getResultFromSubmission(submission: Submission): GradingResult | null {
        return submission.ai_response;
    }

    resetState(): void {
        this.gradingState.set('idle');
        this.gradingProgress.set('');
    }

    /**
     * Clean up all active subscriptions.
     */
    cleanupSubscriptions(): void {
        this.activeChannels.forEach((channel) => {
            this.supabase.client.removeChannel(channel);
        });
        this.activeChannels.clear();
    }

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
