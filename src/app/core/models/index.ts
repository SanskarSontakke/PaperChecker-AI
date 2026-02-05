// Core data models for PaperChecker

/**
 * Represents a teacher/user in the system.
 * Corresponds to the 'teachers' table in Supabase.
 */
export interface Teacher {
    /** Unique identifier for the teacher (UUID) */
    id: string;
    /** Email address of the teacher */
    email: string;
    /** Full name of the teacher */
    name: string | null;
    /** URL to the teacher's avatar image */
    avatar_url: string | null;
    /** Timestamp when the record was created */
    created_at: string;
}

/**
 * Represents a class managed by a teacher.
 * Corresponds to the 'classes' table.
 */
export interface Class {
    /** Unique identifier for the class (UUID) */
    id: string;
    /** ID of the teacher who owns this class */
    teacher_id: string;
    /** Name of the class (e.g., "Grade 10 Science") */
    name: string;
    /** Division or section (e.g., "A", "B") */
    division: string | null;
    /** Timestamp when the record was created */
    created_at: string;
    /** Count of students in this class (computed field) */
    student_count?: number;
}

/**
 * Represents a student enrolled in a class.
 * Corresponds to the 'students' table.
 */
export interface Student {
    /** Unique identifier for the student (UUID) */
    id: string;
    /** ID of the class the student belongs to */
    class_id: string;
    /** Full name of the student */
    name: string;
    /** Roll number or student ID */
    roll_number: string;
    /** Timestamp when the record was created */
    created_at: string;
}

/**
 * Difficulty level for grading an exam.
 * - 'easy': Lenient grading
 * - 'medium': Standard grading
 * - 'hard': Strict grading
 */
export type GradingDifficulty = 'easy' | 'medium' | 'hard';

/**
 * Represents an exam created for a class.
 * Corresponds to the 'exams' table.
 */
export interface Exam {
    /** Unique identifier for the exam (UUID) */
    id: string;
    /** ID of the class taking this exam */
    class_id: string;
    /** Name of the exam (e.g., "Midterm 2024") */
    name: string;
    /** Date of the exam */
    date: string;
    /** Total marks available for the exam */
    total_marks: number;
    /** Difficulty level for AI grading */
    grading_difficulty: GradingDifficulty;
    /** URL to the uploaded question paper PDF */
    question_paper_url: string | null;
    /** URL to the uploaded answer key PDF */
    answer_key_url: string | null;
    /** Timestamp when the record was created */
    created_at: string;
    /** Number of submissions that have been graded (computed) */
    graded_count?: number;
    /** Total number of students expected to take the exam (computed) */
    total_students?: number;
    /** Whether to check for handwriting legibility */
    handwriting_check?: boolean;
    /** Maximum marks to deduct for poor handwriting */
    handwriting_max_marks?: number;
    /** Whether to check for grammatical errors */
    grammar_check?: boolean;
    /** Maximum marks to deduct for grammar mistakes */
    grammar_max_marks?: number;
}

/**
 * Represents a student's submission for an exam.
 * Corresponds to the 'submissions' table.
 */
export interface Submission {
    /** Unique identifier for the submission (UUID) */
    id: string;
    /** ID of the exam this submission belongs to */
    exam_id: string;
    /** ID of the student who submitted */
    student_id: string;
    /** URL to the uploaded student answer sheet PDF */
    submission_url: string | null;
    /** Current status of the submission */
    status: 'pending' | 'processing' | 'graded' | 'error';
    /** Total marks obtained (null if not yet graded) */
    marks_obtained: number | null;
    /** Detailed AI grading result (JSON) */
    ai_response: GradingResult | null;
    /** Timestamp when the record was created */
    created_at: string;
    /** Timestamp when grading was completed */
    graded_at: string | null;
    /** Error message if grading failed */
    error_message: string | null;
}

/**
 * Structured result from the AI grading process.
 * Stored in the 'ai_response' column of the submission.
 */
export interface GradingResult {
    /** Name of the student as identified by AI */
    studentName: string;
    /** Total marks obtained after all deductions */
    totalMarksObtained: number;
    /** Maximum possible marks for the exam */
    maxMarks: number;
    /** Detailed breakdown for each question */
    questions: QuestionResult[];
    /** Overall performance summary */
    overallSummary: string;
    /** Analysis of student's strengths */
    strengthsAnalysis: string;
    /** Areas needing improvement */
    improvementAreas: string;
    /** Specific study tips */
    studyRecommendations: string;
    /** Penalty points deducted for handwriting */
    handwritingPenalty?: number;
}

/**
 * Detailed grading result for a single question.
 */
export interface QuestionResult {
    /** Question number or identifier */
    questionNo: string;
    /** Marks awarded for this question */
    marks: number;
    /** Maximum marks for this question */
    maxMarks: number;
    /** Grading status */
    status: 'Correct' | 'Partial' | 'Incorrect';
    /** Summary of what the student wrote */
    studentAnswer: string;
    /** Summary of the correct answer */
    correctAnswer: string;
    /** Detailed explanation of the grading */
    detailedExplanation: string;
    /** Analysis of any mistakes made */
    mistakeAnalysis: string;
    /** Key concepts covered by this question */
    conceptsCovered: string[];
    /** Penalty points deducted for grammar in this question */
    grammarPenalty?: number;
}

// --- DTOs (Data Transfer Objects) for creating entities ---

/**
 * Data required to create a new class.
 */
export interface CreateClassDto {
    /** Name of the class */
    name: string;
    /** Division or section */
    division?: string;
}

/**
 * Data required to create a new student.
 */
export interface CreateStudentDto {
    /** Full name of the student */
    name: string;
    /** Roll number */
    roll_number: string;
    /** ID of the class the student is being added to */
    class_id: string;
}

/**
 * Data required to create a new exam.
 */
export interface CreateExamDto {
    /** Name of the exam */
    name: string;
    /** Date of the exam (ISO string) */
    date: string;
    /** Total marks for the exam */
    total_marks: number;
    /** Grading difficulty level */
    grading_difficulty: GradingDifficulty;
    /** ID of the class taking the exam */
    class_id: string;
    /** Enable handwriting check */
    handwriting_check?: boolean;
    /** Max marks for handwriting penalty */
    handwriting_max_marks?: number;
    /** Enable grammar check */
    grammar_check?: boolean;
    /** Max marks for grammar penalty */
    grammar_max_marks?: number;
}
