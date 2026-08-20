import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Class, CreateClassDto } from '../models';

/**
 * Service for managing Class entities.
 * Handles CRUD operations for classes and related student counts.
 */
@Injectable({
    providedIn: 'root'
})
export class ClassService {
    private supabase = inject(SupabaseService);

    /**
     * Fetches all classes, ordered by creation date (newest first).
     * Also fetches the student count for each class efficiently.
     * @returns Promise resolving to an array of Class objects with student counts.
     */
    async getClasses(): Promise<Class[]> {
        const { data, error } = await this.supabase.client
            .from('classes')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching classes:', error);
            throw error;
        }

        // Get student counts for each class
        const classesWithCounts: Class[] = [];
        for (const cls of (data || [])) {
            const { count } = await this.supabase.client
                .from('students')
                .select('*', { count: 'exact', head: true })
                .eq('class_id', cls.id);

            classesWithCounts.push({
                ...(cls as Class),
                student_count: count || 0
            });
        }

        return classesWithCounts;
    }

    /**
     * Fetches a single class by its ID.
     * Includes the student count.
     * @param id The UUID of the class
     */
    async getClassById(id: string): Promise<Class | null> {
        const { data, error } = await this.supabase.client
            .from('classes')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            if (error.code === 'PGRST116') return null;
            console.error('Error fetching class:', error);
            throw error;
        }

        if (!data) return null;

        const { count } = await this.supabase.client
            .from('students')
            .select('*', { count: 'exact', head: true })
            .eq('class_id', id);

        return {
            ...(data as Class),
            student_count: count || 0
        };
    }

    /**
     * Creates a new class for the current teacher.
     * @param dto Data for creating the class
     */
    async createClass(dto: CreateClassDto): Promise<Class> {
        const user = this.supabase.user();
        if (!user) throw new Error('Not authenticated');

        const { data, error } = await this.supabase.client
            .from('classes')
            .insert({
                name: dto.name,
                division: dto.division || null,
                teacher_id: user.id
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating class:', error);
            throw error;
        }

        return { ...(data as Class), student_count: 0 };
    }

    /**
     * Deletes a class by ID.
     * Note: Database constraints (CASCADE) should handle related data deletion.
     * @param id The UUID of the class to delete
     */
    async deleteClass(id: string): Promise<void> {
        const { error } = await this.supabase.client
            .from('classes')
            .delete()
            .eq('id', id);

        if (error) {
            console.error('Error deleting class:', error);
            throw error;
        }
    }
}
