import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Student, CreateStudentDto } from '../models';

/**
 * Service for managing Student entities.
 * Handles CRUD operations for students within a class.
 */
@Injectable({
    providedIn: 'root'
})
export class StudentService {
    private supabase = inject(SupabaseService);

    /**
     * Fetches all students in a specific class, ordered by roll number.
     * @param classId The UUID of the class
     */
    async getStudentsByClass(classId: string): Promise<Student[]> {
        const { data, error } = await this.supabase.client
            .from('students')
            .select('*')
            .eq('class_id', classId)
            .order('roll_number', { ascending: true });

        if (error) {
            console.error('Error fetching students:', error);
            throw error;
        }

        return (data || []) as Student[];
    }

    /**
     * Fetches a single student by ID.
     * Returns null if no matching student exists (rather than throwing).
     * @param id The UUID of the student
     */
    async getStudentById(id: string): Promise<Student | null> {
        const { data, error } = await this.supabase.client
            .from('students')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null;
            console.error('Error fetching student:', error);
            throw error;
        }

        return data as Student;
    }

    /**
     * Creates a new student.
     * Checks for duplicate roll numbers within the class before creating; the
     * `students_class_id_roll_number_key` unique constraint is the authoritative
     * guard against a race between concurrent requests, surfaced here as the
     * same friendly message.
     * @param dto Data for creating the student
     * @throws Error if a student with the same roll number exists in the class
     */
    async createStudent(dto: CreateStudentDto): Promise<Student> {
        // Check for duplicate roll number
        const { data: existing } = await this.supabase.client
            .from('students')
            .select('id')
            .eq('class_id', dto.class_id)
            .eq('roll_number', dto.roll_number)
            .single();

        if (existing) {
            throw new Error('A student with this roll number already exists in this class');
        }

        const { data, error } = await this.supabase.client
            .from('students')
            .insert({
                name: dto.name,
                roll_number: dto.roll_number,
                class_id: dto.class_id
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') {
                throw new Error('A student with this roll number already exists in this class');
            }
            console.error('Error creating student:', error);
            throw error;
        }

        return data as Student;
    }

    /**
     * Updates an existing student record.
     * @param id The UUID of the student
     * @param updates Partial object containing fields to update
     */
    async updateStudent(id: string, updates: Partial<CreateStudentDto>): Promise<Student> {
        const { data, error } = await this.supabase.client
            .from('students')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('Error updating student:', error);
            throw error;
        }

        return data as Student;
    }

    /**
     * Deletes a student by ID.
     * @param id The UUID of the student
     */
    async deleteStudent(id: string): Promise<void> {
        const { error } = await this.supabase.client
            .from('students')
            .delete()
            .eq('id', id);

        if (error) {
            console.error('Error deleting student:', error);
            throw error;
        }
    }
}
