import { TestBed } from '@angular/core/testing';
import { ClassService } from './class.service';
import { SupabaseService } from './supabase.service';
import { mockQueryBuilder, mockSupabaseService } from './testing/supabase-mock';

describe('ClassService', () => {
    let service: ClassService;

    function setup(supabaseMock: ReturnType<typeof mockSupabaseService>) {
        TestBed.configureTestingModule({
            providers: [
                ClassService,
                { provide: SupabaseService, useValue: supabaseMock },
            ],
        });
        service = TestBed.inject(ClassService);
    }

    describe('getClassById', () => {
        it('returns null when the class does not exist (PGRST116) instead of throwing', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'no rows', code: 'PGRST116' } }),
            });
            setup(supabaseMock);

            const result = await service.getClassById('missing-id');

            expect(result).toBeNull();
        });

        it('still throws on a genuine database error', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'connection refused' } }),
            });
            setup(supabaseMock);

            await expectAsync(service.getClassById('any-id')).toBeRejected();
        });
    });

    describe('createClass', () => {
        it('throws when there is no authenticated user', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: {}, error: null }),
                userId: undefined,
            });
            setup(supabaseMock);

            await expectAsync(service.createClass({ name: 'Grade 10' })).toBeRejectedWithError('Not authenticated');
        });

        it('scopes the new class to the authenticated teacher', async () => {
            const insertedPayloads: unknown[] = [];
            const supabaseMock = mockSupabaseService({
                fromImpl: () => {
                    const builder = mockQueryBuilder({ data: { id: 'class-1' }, error: null });
                    (builder['insert'] as jasmine.Spy).and.callFake((payload: unknown) => {
                        insertedPayloads.push(payload);
                        return builder;
                    });
                    return builder;
                },
                userId: 'teacher-1',
            });
            setup(supabaseMock);

            await service.createClass({ name: 'Grade 10', division: 'A' });

            expect(insertedPayloads[0]).toEqual({ name: 'Grade 10', division: 'A', teacher_id: 'teacher-1' });
        });
    });
});
