import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Student, CreateStudentDto } from '../models';

@Injectable({
    providedIn: 'root'
})
export class StudentService {
    private supabase = inject(SupabaseService);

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

    async getStudentById(id: string): Promise<Student | null> {
        const { data, error } = await this.supabase.client
            .from('students')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            console.error('Error fetching student:', error);
            throw error;
        }

        return data as Student;
    }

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
            console.error('Error creating student:', error);
            throw error;
        }

        return data as Student;
    }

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
