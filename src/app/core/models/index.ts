// Core data models for PaperChecker

export interface Teacher {
    id: string;
    email: string;
    name: string | null;
    avatar_url: string | null;
    created_at: string;
}

export interface Class {
    id: string;
    teacher_id: string;
    name: string;
    division: string | null;
    created_at: string;
    student_count?: number;
}

export interface Student {
    id: string;
    class_id: string;
    name: string;
    roll_number: string;
    created_at: string;
}

export type GradingDifficulty = 'easy' | 'medium' | 'hard';

export interface Exam {
    id: string;
    class_id: string;
    name: string;
    date: string;
    total_marks: number;
    grading_difficulty: GradingDifficulty;
    question_paper_url: string | null;
    answer_key_url: string | null;
    created_at: string;
    graded_count?: number;
    total_students?: number;
    handwriting_check?: boolean;
    handwriting_max_marks?: number;
    grammar_check?: boolean;
    grammar_max_marks?: number;
}

export interface Submission {
    id: string;
    exam_id: string;
    student_id: string;
    submission_url: string | null;
    status: 'pending' | 'processing' | 'graded' | 'error';
    marks_obtained: number | null;
    ai_response: GradingResult | null;
    created_at: string;
    graded_at: string | null;
    error_message: string | null;
}

export interface GradingResult {
    studentName: string;
    totalMarksObtained: number;
    maxMarks: number;
    questions: QuestionResult[];
    overallSummary: string;           // Overall performance summary
    strengthsAnalysis: string;        // What the student did well
    improvementAreas: string;         // Areas needing improvement
    studyRecommendations: string;     // Specific study tips
    handwritingPenalty?: number;
}

export interface QuestionResult {
    questionNo: string;
    marks: number;
    maxMarks: number;
    status: 'Correct' | 'Partial' | 'Incorrect';
    studentAnswer: string;            // What student wrote (summary)
    correctAnswer: string;            // What the correct answer should be
    detailedExplanation: string;      // Detailed theoretical explanation
    mistakeAnalysis: string;          // What went wrong (if applicable)
    conceptsCovered: string[];        // Key concepts tested
    grammarPenalty?: number;
}

// DTOs for creating entities
export interface CreateClassDto {
    name: string;
    division?: string;
}

export interface CreateStudentDto {
    name: string;
    roll_number: string;
    class_id: string;
}

export interface CreateExamDto {
    name: string;
    date: string;
    total_marks: number;
    grading_difficulty: GradingDifficulty;
    class_id: string;
    handwriting_check?: boolean;
    handwriting_max_marks?: number;
    grammar_check?: boolean;
    grammar_max_marks?: number;
}
