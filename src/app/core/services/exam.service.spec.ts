import { TestBed } from '@angular/core/testing';
import { ExamService } from './exam.service';
import { SupabaseService } from './supabase.service';
import { CreateExamDto } from '../models';
import { mockQueryBuilder, mockSupabaseService, mockStorageBucket } from './testing/supabase-mock';

describe('ExamService', () => {
    let service: ExamService;

    function setup(supabaseMock: ReturnType<typeof mockSupabaseService>) {
        TestBed.configureTestingModule({
            providers: [
                ExamService,
                { provide: SupabaseService, useValue: supabaseMock },
            ],
        });
        service = TestBed.inject(ExamService);
    }

    describe('createExam', () => {
        it('sends every field from CreateExamDto to the insert call (regression test for the dropped-fields bug)', async () => {
            const dto: CreateExamDto = {
                name: 'Midterm',
                date: '2026-07-01',
                total_marks: 100,
                class_id: 'class-1',
                grading_difficulty: 'hard',
                handwriting_check: true,
                handwriting_max_marks: 5,
                grammar_check: true,
                grammar_max_marks: 2,
            };

            const insertedPayloads: unknown[] = [];
            const supabaseMock = mockSupabaseService({
                fromImpl: () => {
                    const builder = mockQueryBuilder({
                        data: { id: 'exam-1', ...dto },
                        error: null,
                    });
                    (builder['insert'] as jasmine.Spy).and.callFake((payload: unknown) => {
                        insertedPayloads.push(payload);
                        return builder;
                    });
                    return builder;
                },
            });
            setup(supabaseMock);

            await service.createExam(dto);

            expect(insertedPayloads.length).toBe(1);
            expect(insertedPayloads[0]).toEqual({
                name: 'Midterm',
                date: '2026-07-01',
                total_marks: 100,
                class_id: 'class-1',
                grading_difficulty: 'hard',
                handwriting_check: true,
                handwriting_max_marks: 5,
                grammar_check: true,
                grammar_max_marks: 2,
            });
        });

        it('initializes graded_count and total_students to 0 on the returned exam', async () => {
            const dto: CreateExamDto = {
                name: 'Midterm',
                date: '2026-07-01',
                total_marks: 100,
                class_id: 'class-1',
                grading_difficulty: 'medium',
            };
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: { id: 'exam-1', ...dto }, error: null }),
            });
            setup(supabaseMock);

            const result = await service.createExam(dto);

            expect(result.graded_count).toBe(0);
            expect(result.total_students).toBe(0);
        });

        it('throws when the insert fails', async () => {
            const dto: CreateExamDto = {
                name: 'Midterm',
                date: '2026-07-01',
                total_marks: 100,
                class_id: 'class-1',
                grading_difficulty: 'medium',
            };
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'insert failed' } }),
            });
            setup(supabaseMock);

            await expectAsync(service.createExam(dto)).toBeRejected();
        });
    });

    describe('getExamById', () => {
        it('returns null when the exam does not exist (PGRST116) instead of throwing', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'no rows', code: 'PGRST116' } }),
            });
            setup(supabaseMock);

            const result = await service.getExamById('missing-id');

            expect(result).toBeNull();
        });

        it('still throws on a genuine database error', async () => {
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: null, error: { message: 'connection refused', code: '08006' } }),
            });
            setup(supabaseMock);

            await expectAsync(service.getExamById('any-id')).toBeRejected();
        });

        it('returns the exam when found', async () => {
            const exam = { id: 'exam-1', name: 'Midterm' };
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: exam, error: null }),
            });
            setup(supabaseMock);

            const result = await service.getExamById('exam-1');

            expect(result).toEqual(exam as never);
        });
    });

    describe('uploadQuestionPaper / uploadAnswerKey', () => {
        it('stores the storage path (not a public URL) on the exam and never calls getPublicUrl', async () => {
            const file = new File(['content'], 'paper.pdf', { type: 'application/pdf' });
            const storageBucket = mockStorageBucket();
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: {}, error: null }),
            });
            (supabaseMock.client.storage.from as jasmine.Spy).and.returnValue(storageBucket);
            setup(supabaseMock);

            const path = await service.uploadQuestionPaper('exam-1', file);

            expect(path).toBe('question-papers/exam-1/paper.pdf');
            expect(storageBucket.getPublicUrl).not.toHaveBeenCalled();
        });

        it('answer key upload also returns a storage path', async () => {
            const file = new File(['content'], 'key.pdf', { type: 'application/pdf' });
            const storageBucket = mockStorageBucket();
            const supabaseMock = mockSupabaseService({
                fromImpl: () => mockQueryBuilder({ data: {}, error: null }),
            });
            (supabaseMock.client.storage.from as jasmine.Spy).and.returnValue(storageBucket);
            setup(supabaseMock);

            const path = await service.uploadAnswerKey('exam-1', file);

            expect(path).toBe('answer-keys/exam-1/key.pdf');
        });

        it('throws and does not touch the exams table when the storage upload fails', async () => {
            const file = new File(['content'], 'paper.pdf', { type: 'application/pdf' });
            const storageBucket = mockStorageBucket({ uploadError: { message: 'quota exceeded' } });
            const examUpdateBuilder = mockQueryBuilder({ data: {}, error: null });
            const supabaseMock = mockSupabaseService({
                fromImpl: () => examUpdateBuilder,
            });
            (supabaseMock.client.storage.from as jasmine.Spy).and.returnValue(storageBucket);
            setup(supabaseMock);

            await expectAsync(service.uploadQuestionPaper('exam-1', file)).toBeRejected();
            expect(examUpdateBuilder['update']).not.toHaveBeenCalled();
        });
    });
});
