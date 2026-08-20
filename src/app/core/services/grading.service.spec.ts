import { TestBed } from '@angular/core/testing';
import { GradingService } from './grading.service';
import { SupabaseService } from './supabase.service';
import { ExamService } from './exam.service';
import { mockQueryBuilder, mockSupabaseService, mockStorageBucket } from './testing/supabase-mock';

describe('GradingService', () => {
    let service: GradingService;

    function setup(supabaseMock: ReturnType<typeof mockSupabaseService>) {
        TestBed.configureTestingModule({
            providers: [
                GradingService,
                { provide: SupabaseService, useValue: supabaseMock },
                { provide: ExamService, useValue: {} },
            ],
        });
        service = TestBed.inject(GradingService);
    }

    const file = new File(['content'], 'answers.pdf', { type: 'application/pdf' });

    describe('queueGrading', () => {
        it('stores the storage path (not a public URL) in submission_url and never calls getPublicUrl', async () => {
            const storageBucket = mockStorageBucket();
            const upsertPayloads: unknown[] = [];
            const supabaseMock = mockSupabaseService({
                fromImpl: (table: string) => {
                    if (table === 'submissions') {
                        const builder = mockQueryBuilder({ data: { status: 'graded' }, error: null });
                        (builder['upsert'] as jasmine.Spy).and.callFake((payload: unknown) => {
                            upsertPayloads.push(payload);
                            return builder;
                        });
                        return builder;
                    }
                    return mockQueryBuilder({ data: {}, error: null });
                },
                invokeResult: { data: { success: true }, error: null },
            });
            (supabaseMock.client.storage.from as jasmine.Spy).and.returnValue(storageBucket);
            setup(supabaseMock);

            await service.queueGrading('exam-1', 'student-1', 'Alice', 'Grade 10', file);

            expect(storageBucket.getPublicUrl).not.toHaveBeenCalled();
            const firstUpsert = upsertPayloads[0] as { submission_url: string; status: string };
            expect(firstUpsert.submission_url).toBe('submissions/exam-1/student-1/answers.pdf');
            expect(firstUpsert.status).toBe('processing');
        });

        it('invokes the grade-submission edge function with the same storage path that was uploaded', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: { status: 'graded' }, error: null }),
                invokeResult: { data: { success: true }, error: null },
            });
            setup(supabaseMock);

            await service.queueGrading('exam-1', 'student-1', 'Alice', 'Grade 10', file);

            expect(supabaseMock.client.functions.invoke).toHaveBeenCalledWith('grade-submission', {
                body: {
                    exam_id: 'exam-1',
                    student_id: 'student-1',
                    student_name: 'Alice',
                    submission_path: 'submissions/exam-1/student-1/answers.pdf',
                },
            });
        });

        it('sets gradingState to complete when the submission ends up graded', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: { status: 'graded' }, error: null }),
                invokeResult: { data: { success: true }, error: null },
            });
            setup(supabaseMock);

            await service.queueGrading('exam-1', 'student-1', 'Alice', 'Grade 10', file);

            expect(service.gradingState()).toBe('complete');
        });

        it('marks the submission as error and throws when the edge function returns a transport error', async () => {
            const updateBuilder = mockQueryBuilder({ data: {}, error: null });
            const supabaseMock = mockSupabaseService({
                fromImpl: () => updateBuilder,
                invokeResult: { data: null, error: { message: 'network error' } },
            });
            setup(supabaseMock);

            await expectAsync(
                service.queueGrading('exam-1', 'student-1', 'Alice', 'Grade 10', file)
            ).toBeRejectedWithError('network error');

            expect(service.gradingState()).toBe('error');
        });

        it('marks the submission as error and throws when the edge function returns an application-level failure', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: {}, error: null }),
                invokeResult: { data: { success: false, error: 'Forbidden' }, error: null },
            });
            setup(supabaseMock);

            await expectAsync(
                service.queueGrading('exam-1', 'student-1', 'Alice', 'Grade 10', file)
            ).toBeRejectedWithError('Forbidden');

            expect(service.gradingState()).toBe('error');
        });

        it('enforces the client-side rate limit after 10 requests within the window', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: { status: 'graded' }, error: null }),
                invokeResult: { data: { success: true }, error: null },
            });
            setup(supabaseMock);

            for (let i = 0; i < 10; i++) {
                await service.queueGrading('exam-1', `student-${i}`, 'Alice', 'Grade 10', file);
            }

            await expectAsync(
                service.queueGrading('exam-1', 'student-11', 'Alice', 'Grade 10', file)
            ).toBeRejectedWithError('Rate limit exceeded. Please wait a minute.');
        });
    });

    describe('getResultFromSubmission', () => {
        it('extracts ai_response from the submission', () => {
            const supabaseMock = mockSupabaseService({ fromImpl: () => mockQueryBuilder({ data: {}, error: null }) });
            setup(supabaseMock);

            const submission = { ai_response: { totalMarksObtained: 8 } } as never;
            expect(service.getResultFromSubmission(submission)).toEqual({ totalMarksObtained: 8 } as never);
        });
    });
});
