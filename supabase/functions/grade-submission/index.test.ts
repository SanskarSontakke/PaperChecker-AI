// Deno tests for the pure/testable logic inside grade-submission's edge function.
// Run with: deno test --allow-none supabase/functions/grade-submission/index.test.ts
//
// These cover exactly the pieces changed by the backend security audit:
// - submission_path validation (closes the "attacker-controlled path" finding)
// - UUID format validation
// - parseResponse's JSON repair / force-correct / total recalculation logic
// - buildPrompt's answer-key-missing branch

import { assert, assertEquals, assertFalse } from "jsr:@std/assert@1";
import { UUID_RE, isValidSubmissionPath, buildPrompt, parseResponse } from "./index.ts";

const EXAM_ID = "11111111-1111-1111-1111-111111111111";
const STUDENT_ID = "22222222-2222-2222-2222-222222222222";
const OTHER_EXAM_ID = "99999999-9999-9999-9999-999999999999";
const OTHER_STUDENT_ID = "88888888-8888-8888-8888-888888888888";

// --- UUID_RE ---

Deno.test("UUID_RE accepts a well-formed v4-shaped UUID", () => {
    assert(UUID_RE.test(EXAM_ID));
});

Deno.test("UUID_RE rejects non-UUID strings", () => {
    assertFalse(UUID_RE.test("not-a-uuid"));
    assertFalse(UUID_RE.test("11111111-1111-1111-1111-11111111111")); // one char short
    assertFalse(UUID_RE.test(""));
});

// --- isValidSubmissionPath (the core fix for the path-traversal / cross-tenant finding) ---

Deno.test("isValidSubmissionPath accepts a path inside the caller's own exam/student folder", () => {
    const path = `submissions/${EXAM_ID}/${STUDENT_ID}/answer.pdf`;
    assert(isValidSubmissionPath(EXAM_ID, STUDENT_ID, path));
});

Deno.test("isValidSubmissionPath accepts nested filenames inside the owned folder", () => {
    const path = `submissions/${EXAM_ID}/${STUDENT_ID}/scans/page-1.pdf`;
    assert(isValidSubmissionPath(EXAM_ID, STUDENT_ID, path));
});

Deno.test("isValidSubmissionPath rejects a path pointing at a different exam", () => {
    const path = `submissions/${OTHER_EXAM_ID}/${STUDENT_ID}/answer.pdf`;
    assertFalse(isValidSubmissionPath(EXAM_ID, STUDENT_ID, path));
});

Deno.test("isValidSubmissionPath rejects a path pointing at a different student", () => {
    const path = `submissions/${EXAM_ID}/${OTHER_STUDENT_ID}/answer.pdf`;
    assertFalse(isValidSubmissionPath(EXAM_ID, STUDENT_ID, path));
});

Deno.test("isValidSubmissionPath rejects a path pointing at a sibling top-level prefix", () => {
    // e.g. trying to read another exam's answer key instead of a submission
    const path = `answer-keys/${EXAM_ID}/key.pdf`;
    assertFalse(isValidSubmissionPath(EXAM_ID, STUDENT_ID, path));
});

Deno.test("isValidSubmissionPath rejects path traversal attempts even with a matching prefix", () => {
    const path = `submissions/${EXAM_ID}/${STUDENT_ID}/../../${OTHER_EXAM_ID}/${OTHER_STUDENT_ID}/answer.pdf`;
    assertFalse(isValidSubmissionPath(EXAM_ID, STUDENT_ID, path));
});

Deno.test("isValidSubmissionPath rejects an empty path", () => {
    assertFalse(isValidSubmissionPath(EXAM_ID, STUDENT_ID, ""));
});

// --- buildPrompt ---

const baseExam = {
    id: EXAM_ID,
    class_id: "class-1",
    name: "Midterm",
    total_marks: 100,
    grading_difficulty: "medium" as const,
    answer_key_url: null,
};

Deno.test("buildPrompt includes a no-answer-key note when hasAnswerKey is false", () => {
    const prompt = buildPrompt(baseExam, "Alice", 100, false);
    assert(prompt.includes("No answer key is available"));
});

Deno.test("buildPrompt omits the no-answer-key note when hasAnswerKey is true", () => {
    const prompt = buildPrompt(baseExam, "Alice", 100, true);
    assertFalse(prompt.includes("No answer key is available"));
});

Deno.test("buildPrompt includes handwriting instructions only when handwriting_check is enabled", () => {
    const withCheck = buildPrompt({ ...baseExam, handwriting_check: true, handwriting_max_marks: 5 }, "Alice", 100, true);
    assert(withCheck.includes("Deduct up to 5 marks total"));

    const withoutCheck = buildPrompt(baseExam, "Alice", 100, true);
    assert(withoutCheck.includes('"handwritingPenalty": 0'));
});

// --- parseResponse ---

Deno.test("parseResponse parses well-formed JSON and recalculates the total", () => {
    const aiText = JSON.stringify({
        studentName: "Alice",
        handwritingPenalty: 0,
        overallSummary: "Good work",
        questions: [
            { questionNo: "1", maxMarks: 5, marks: 5, status: "Correct", studentAnswer: "Paris", correctAnswer: "Paris" },
            { questionNo: "2", maxMarks: 5, marks: 2, status: "Partial", studentAnswer: "wrong", correctAnswer: "right" },
        ],
    });

    const result = parseResponse(aiText, 10, "Alice");

    assertEquals(result.totalMarksObtained, 7);
    assertEquals(result.maxMarks, 10);
    assertEquals(result.questions.length, 2);
});

Deno.test("parseResponse subtracts the handwriting penalty from the recalculated total", () => {
    const aiText = JSON.stringify({
        studentName: "Alice",
        handwritingPenalty: 3,
        questions: [
            { questionNo: "1", maxMarks: 10, marks: 10, status: "Correct", studentAnswer: "x", correctAnswer: "x" },
        ],
    });

    const result = parseResponse(aiText, 10, "Alice");

    assertEquals(result.totalMarksObtained, 7); // 10 - 3
    assertEquals(result.handwritingPenalty, 3);
});

Deno.test("parseResponse never returns a negative total", () => {
    const aiText = JSON.stringify({
        studentName: "Alice",
        handwritingPenalty: 999,
        questions: [
            { questionNo: "1", maxMarks: 10, marks: 10, status: "Correct", studentAnswer: "x", correctAnswer: "x" },
        ],
    });

    const result = parseResponse(aiText, 10, "Alice");

    assertEquals(result.totalMarksObtained, 0);
});

Deno.test("parseResponse force-corrects a question when the student answer normalizes identically to the correct answer", () => {
    const aiText = JSON.stringify({
        studentName: "Alice",
        handwritingPenalty: 0,
        questions: [
            {
                questionNo: "1",
                maxMarks: 10,
                marks: 3, // AI under-scored it
                status: "Incorrect", // AI marked it wrong
                studentAnswer: "The Mitochondria is the Powerhouse!",
                correctAnswer: "the mitochondria is the powerhouse",
            },
        ],
    });

    const result = parseResponse(aiText, 10, "Alice");

    assertEquals(result.questions[0].status, "Correct");
    assertEquals(result.questions[0].marks, 10);
});

Deno.test("parseResponse does not force-correct very short matching answers (avoids false positives on trivial strings)", () => {
    const aiText = JSON.stringify({
        studentName: "Alice",
        handwritingPenalty: 0,
        questions: [
            { questionNo: "1", maxMarks: 10, marks: 0, status: "Incorrect", studentAnswer: "Hi", correctAnswer: "Hi" },
        ],
    });

    const result = parseResponse(aiText, 10, "Alice");

    // "Hi" normalizes to length 2, at/under the ">5" threshold, so force-correct should NOT apply.
    assertEquals(result.questions[0].status, "Incorrect");
});

Deno.test("parseResponse repairs a response with unbalanced trailing braces", () => {
    // Simulates a truncated/slightly malformed AI response missing closing braces.
    const aiText = `{"studentName":"Alice","handwritingPenalty":0,"questions":[{"questionNo":"1","maxMarks":10,"marks":10,"status":"Correct","studentAnswer":"x","correctAnswer":"x"}]`;

    const result = parseResponse(aiText, 10, "Alice");

    assertEquals(result.totalMarksObtained, 10);
});

Deno.test("parseResponse throws when there is no JSON object in the response", () => {
    let threw = false;
    try {
        parseResponse("The AI refused to answer in JSON.", 10, "Alice");
    } catch {
        threw = true;
    }
    assert(threw);
});

Deno.test("parseResponse falls back to the provided studentName and a generated summary when absent", () => {
    const aiText = JSON.stringify({ questions: [] });

    const result = parseResponse(aiText, 10, "Bob");

    assertEquals(result.studentName, "Bob");
    assertEquals(result.overallSummary, "Scored 0/10");
});
