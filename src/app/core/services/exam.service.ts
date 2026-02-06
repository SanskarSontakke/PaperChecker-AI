import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Exam, CreateExamDto } from '../models';

/**
 * Service for managing Exam entities.
 * Handles CRUD operations, file uploads (question papers/answer keys),
 * and statistics (graded counts).
 */
@Injectable({
    providedIn: 'root'
})
export class ExamService {
    private supabase = inject(SupabaseService);

    /**
     * Fetches all exams for a specific class.
     * Includes statistics: total students in class and number of graded submissions.
     * @param classId The UUID of the class
     */
    async getExamsByClass(classId: string): Promise<Exam[]> {
        const { data, error } = await this.supabase.client
            .from('exams')
            .select('*')
            .eq('class_id', classId)
            .order('date', { ascending: false });

        if (error) {
            console.error('Error fetching exams:', error);
            throw error;
        }

        // Get student count for the class
        const { count: studentCount } = await this.supabase.client
            .from('students')
            .select('*', { count: 'exact', head: true })
            .eq('class_id', classId);

        // Get graded counts for each exam
        const examsWithCounts: Exam[] = [];
        for (const exam of (data || [])) {
            const { count: gradedCount } = await this.supabase.client
                .from('submissions')
                .select('*', { count: 'exact', head: true })
                .eq('exam_id', exam.id)
                .eq('status', 'graded');

            examsWithCounts.push({
                ...exam,
                total_students: studentCount || 0,
                graded_count: gradedCount || 0
            });
        }

        return examsWithCounts;
    }

    /**
     * Fetches a single exam by ID.
     * @param id The UUID of the exam
     */
    async getExamById(id: string): Promise<Exam | null> {
        const { data, error } = await this.supabase.client
            .from('exams')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            console.error('Error fetching exam:', error);
            throw error;
        }

        return data as Exam;
    }

    /**
     * Creates a new exam.
     * @param dto Data for creating the exam
     */
    async createExam(dto: CreateExamDto): Promise<Exam> {
        const { data, error } = await this.supabase.client
            .from('exams')
            .insert({
                name: dto.name,
                date: dto.date,
                total_marks: dto.total_marks,
                class_id: dto.class_id
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating exam:', error);
            throw error;
        }

        return { ...(data as Exam), graded_count: 0, total_students: 0 };
    }

    /**
     * Uploads a question paper PDF for an exam.
     * Updates the exam record with the public URL of the uploaded file.
     * @param examId The UUID of the exam
     * @param file The PDF file
     * @returns The public URL of the uploaded file
     */
    async uploadQuestionPaper(examId: string, file: File): Promise<string> {
        const path = `question-papers/${examId}/${file.name}`;

        const { error: uploadError } = await this.supabase.client.storage
            .from('exam-files')
            .upload(path, file, { upsert: true });

        if (uploadError) {
            console.error('Error uploading question paper:', uploadError);
            throw uploadError;
        }

        const { data: { publicUrl } } = this.supabase.client.storage
            .from('exam-files')
            .getPublicUrl(path);

        // Update exam with the URL
        await this.supabase.client
            .from('exams')
            .update({ question_paper_url: publicUrl })
            .eq('id', examId);

        return publicUrl;
    }

    /**
     * Uploads an answer key PDF for an exam.
     * Updates the exam record with the public URL of the uploaded file.
     * @param examId The UUID of the exam
     * @param file The PDF file
     * @returns The public URL of the uploaded file
     */
    async uploadAnswerKey(examId: string, file: File): Promise<string> {
        const path = `answer-keys/${examId}/${file.name}`;

        const { error: uploadError } = await this.supabase.client.storage
            .from('exam-files')
            .upload(path, file, { upsert: true });

        if (uploadError) {
            console.error('Error uploading answer key:', uploadError);
            throw uploadError;
        }

        const { data: { publicUrl } } = this.supabase.client.storage
            .from('exam-files')
            .getPublicUrl(path);

        // Update exam with the URL
        await this.supabase.client
            .from('exams')
            .update({ answer_key_url: publicUrl })
            .eq('id', examId);

        return publicUrl;
    }

    /**
     * Deletes an exam by ID.
     * @param id The UUID of the exam
     */
    async deleteExam(id: string): Promise<void> {
        const { error } = await this.supabase.client
            .from('exams')
            .delete()
            .eq('id', id);

        if (error) {
            console.error('Error deleting exam:', error);
            throw error;
        }
    }
}
