import { TestBed } from '@angular/core/testing';
import { StudentService } from './student.service';
import { SupabaseService } from './supabase.service';
import { mockQueryBuilder, mockSupabaseService } from './testing/supabase-mock';

describe('StudentService', () => {
    let service: StudentService;

    function setup(supabaseMock: ReturnType<typeof mockSupabaseService>) {
        TestBed.configureTestingModule({
            providers: [
                StudentService,
                { provide: SupabaseService, useValue: supabaseMock },
            ],
        });
        service = TestBed.inject(StudentService);
    }

    describe('getStudentById', () => {
        it('returns null when the student does not exist (PGRST116) instead of throwing', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'no rows', code: 'PGRST116' } }),
            });
            setup(supabaseMock);

            const result = await service.getStudentById('missing-id');

            expect(result).toBeNull();
        });

        it('still throws on a genuine database error', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'connection refused' } }),
            });
            setup(supabaseMock);

            await expectAsync(service.getStudentById('any-id')).toBeRejected();
        });
    });

    describe('createStudent', () => {
        const dto = { name: 'Alice', roll_number: '12', class_id: 'class-1' };

        it('rejects with a friendly message when the pre-check finds an existing roll number', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: { id: 'existing-student' }, error: null }),
            });
            setup(supabaseMock);

            await expectAsync(service.createStudent(dto)).toBeRejectedWithError(
                'A student with this roll number already exists in this class'
            );
        });

        it('creates the student when the pre-check finds nothing and the insert succeeds', async () => {
            let callCount = 0;
            const supabaseMock = mockSupabaseService({
                fromImpl: () => {
                    callCount++;
                    if (callCount === 1) {
                        // duplicate pre-check: nothing found
                        return mockQueryBuilder({ data: null, error: null });
                    }
                    // insert
                    return mockQueryBuilder({ data: { id: 'student-1', ...dto }, error: null });
                },
            });
            setup(supabaseMock);

            const result = await service.createStudent(dto);

            expect(result).toEqual({ id: 'student-1', ...dto } as never);
        });

        it('converts a race-condition unique-violation (23505) from the insert into the same friendly message', async () => {
            let callCount = 0;
            const supabaseMock = mockSupabaseService({
                fromImpl: () => {
                    callCount++;
                    if (callCount === 1) {
                        // pre-check passed (no duplicate seen yet)
                        return mockQueryBuilder({ data: null, error: null });
                    }
                    // insert races with a concurrent request and hits the DB constraint
                    return mockQueryBuilder({ data: null, error: { message: 'duplicate key value violates unique constraint', code: '23505' } });
                },
            });
            setup(supabaseMock);

            await expectAsync(service.createStudent(dto)).toBeRejectedWithError(
                'A student with this roll number already exists in this class'
            );
        });

        it('propagates other insert errors unchanged', async () => {
            let callCount = 0;
            const supabaseMock = mockSupabaseService({
                fromImpl: () => {
                    callCount++;
                    if (callCount === 1) return mockQueryBuilder({ data: null, error: null });
                    return mockQueryBuilder({ data: null, error: { message: 'connection refused', code: '08006' } });
                },
            });
            setup(supabaseMock);

            await expectAsync(service.createStudent(dto)).toBeRejected();
        });
    });
});
