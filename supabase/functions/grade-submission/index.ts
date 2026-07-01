// Supabase Edge Function: grade-submission
// Processes PDF submissions using NVIDIA AI for grading

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

// Types
interface GradingRequest {
    exam_id: string;
    student_id: string;
    student_name: string;
    submission_path: string;
}

interface QuestionResult {
    questionNo: string;
    marks: number;
    maxMarks: number;
    status: "Correct" | "Partial" | "Incorrect";
    studentAnswer: string;
    correctAnswer: string;
    conceptsCovered: string[];
}

interface GradingResult {
    studentName: string;
    totalMarksObtained: number;
    maxMarks: number;
    questions: QuestionResult[];
    overallSummary: string;
    strengthsAnalysis: string;
    improvementAreas: string;
    studyRecommendations: string;
}

interface Exam {
    id: string;
    name: string;
    total_marks: number;
    grading_difficulty: "easy" | "medium" | "hard";
    answer_key_url: string | null;
    handwriting_check?: boolean;
    handwriting_max_marks?: number;
    grammar_check?: boolean;
    grammar_max_marks?: number;
}

// CORS headers
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
};

// Initialize Supabase client with service role for database updates
function getSupabaseClient() {
    return createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
}

// Initialize NVIDIA API
function getNvdiaApiKey() {
    const apiKey = Deno.env.get("NVIDIA_API_KEY");
    if (!apiKey) {
        throw new Error("NVIDIA_API_KEY not configured");
    }
    return apiKey;
}

// Helper to convert ArrayBuffer to Base64 efficiently
function arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    const chunkSize = 8192; // Avoid stack overflow

    for (let i = 0; i < len; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
        binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
    }

    return btoa(binary);
}

// Fetch PDF from Supabase Storage and convert to base64
async function fetchPdfAsBase64(
    supabase: ReturnType<typeof getSupabaseClient>,
    storagePath: string
): Promise<string> {
    console.time("fetchPdf");
    const { data, error } = await supabase.storage
        .from("exam-files")
        .download(storagePath);
    console.timeEnd("fetchPdf");

    if (error) {
        throw new Error(`Failed to fetch PDF: ${error.message}`);
    }

    console.time("pdfToBase64");
    const arrayBuffer = await data.arrayBuffer();
    const base64 = arrayBufferToBase64(arrayBuffer);
    console.timeEnd("pdfToBase64");
    return base64;
}

// Fetch answer key from URL
async function fetchAnswerKeyAsBase64(url: string): Promise<string | null> {
    try {
        const response = await fetch(url);
        if (!response.ok) return null;

        const arrayBuffer = await response.arrayBuffer();
        return arrayBufferToBase64(arrayBuffer);
    } catch {
        console.log("Answer key not available, grading without it.");
        return null;
    }
}

// Build the grading prompt
function buildPrompt(
    exam: Exam,
    studentName: string,
    totalMarks: number
): string {
    const difficulty = exam.grading_difficulty || "medium";
    const handwritingInstr = exam.handwriting_check
        ? `HANDWRITING: Check for legibility. Deduct up to ${exam.handwriting_max_marks} marks total if handwriting is poor. Return the penalty in "handwritingPenalty" field.`
        : `HANDWRITING: Not checked. Return "handwritingPenalty": 0.`;
    const grammarInstr = exam.grammar_check
        ? `GRAMMAR: Check for grammar mistakes. Deduct up to ${exam.grammar_max_marks} marks per question for bad grammar in "grammarPenalty".`
        : `GRAMMAR: Not checked. Return "grammarPenalty": 0 for each question.`;

    return `
    SYSTEM: You are an AI Grading Assistant. Temperature=0.
    Your goal is to grade the student's submission OBJECTIVELY and ACCURATELY against the provided Answer Key.

    CORE GRADING RULES:
    1. **SEMANTIC MATCHING**: If the student's answer conveys the same meaning as the answer key, mark it CORRECT. Do not penalize for minor wording differences.
    2. **EXACT MATCH**: If the student's text is nearly identical to the answer key, it MUST be marked CORRECT.
    3. **CONCEPTUAL ERRORS**: Only mark INCORRECT if the concept is fundamentally wrong or missing.
    4. **PARTIAL CREDIT**: Award partial marks for partially correct or incomplete answers.
    5. **ANSWER SOURCE**: For "correctAnswer" field, QUOTE text strictly from the provided **Answer Key**. Do NOT copy the student's answer.
    6. **STUDENT ANSWER**: For "studentAnswer" field, transcribe EXACTLY what the student wrote (their handwriting interpretation). This helps verify AI understanding.
    7. **DIAGRAMS**: If a question involves a diagram, do NOT attempt to draw or replicate it. Set "studentAnswer" to "[Diagram - Cannot transcribe]" and evaluate based on labels/descriptions visible.

    STUDENT NAME (USE THIS EXACTLY): ${studentName}
    EXAM: ${exam.name}
    TOTAL MARKS: ${totalMarks}
    GRADING MODE: ${difficulty.toUpperCase()} - OBJECTIVE BUT FAIR
    ${handwritingInstr}
    ${grammarInstr}

    IMPORTANT VALIDATION:
    - Sum of all "maxMarks" across questions MUST equal ${totalMarks}.
    - "totalMarksObtained" = (Sum of all question marks) - handwritingPenalty.
    - Ensure the sum is mathematically correct.

    Return ONLY this JSON (no other text, no markdown):
    {
        "studentName": "${studentName}",
        "totalMarksObtained": <calculated total after penalty>,
        "maxMarks": ${totalMarks},
        "handwritingPenalty": <0 or penalty amount, ALWAYS include this field>,
        "overallSummary": "<one sentence performance summary>",
        "questions": [
            {
                "questionNo": "1",
                "maxMarks": <from paper or estimate>,
                "marks": <0 if wrong, partial if incomplete, maxMarks if correct>,
                "status": "Correct|Partial|Incorrect",
                "grammarPenalty": <0 or deduction amount>,
                "studentAnswer": "<EXACT transcription of what student wrote, or [Diagram - Cannot transcribe]>",
                "correctAnswer": "<EXACT text from Answer Key>"
            }
        ]
    }`;
}

// Call NVIDIA API with multimodal support
async function callNvidiaApi(
    prompt: string,
    pdfBase64: string,
    answerKeyBase64: string | null,
    apiKey: string
): Promise<string> {
    const endpoint = "https://integrate.api.nvidia.com/v1/chat/completions";

    // Build the message with images
    const messageContent: Array<{
        type: string;
        text?: string;
        image_url?: { url: string };
    }> = [
        {
            type: "text",
            text: prompt + "\n\n=== STUDENT ANSWER SHEET (embedded below) ===",
        },
        {
            type: "image_url",
            image_url: {
                url: `data:application/pdf;base64,${pdfBase64}`,
            },
        },
    ];

    // Add answer key if available
    if (answerKeyBase64) {
        messageContent.push({
            type: "text",
            text: "\n\n=== ANSWER KEY (embedded below) ===",
        });
        messageContent.push({
            type: "image_url",
            image_url: {
                url: `data:application/pdf;base64,${answerKeyBase64}`,
            },
        });
    }

    const payload = {
        model: "meta/llama-3.1-120b-instruct",
        messages: [
            {
                role: "user",
                content: messageContent,
            },
        ],
        temperature: 0.0,
        max_tokens: 4096,
        top_p: 0.7,
    };

    const response = await fetch(endpoint, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorData = await response.text();
        throw new Error(
            `NVIDIA API error: ${response.status} - ${errorData}`
        );
    }

    const data = await response.json() as {
        choices?: Array<{ message?: { content: string } }>;
    };
    const responseText = data.choices?.[0]?.message?.content || "";

    if (!responseText) {
        throw new Error("Empty response from NVIDIA API");
    }

    return responseText;
}

// Parse AI response to GradingResult
function parseResponse(
    text: string,
    totalMarks: number,
    studentName: string
): GradingResult {
    let json = text.trim();
    const match = json.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No valid JSON in response");

    json = match[0];

    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(json);
    } catch {
        json = json.replace(/,\s*}/, "}").replace(/,\s*]/, "]");
        const open = (json.match(/\{/g) || []).length;
        const close = (json.match(/\}/g) || []).length;
        for (let i = 0; i < open - close; i++) json += "}";
        parsed = JSON.parse(json);
    }

    console.log("Parsed AI JSON:", JSON.stringify(parsed, null, 2)); // DEBUG: Log parsed JSON

    // Helper to normalize text for comparison
    const normalize = (s: string) => s?.toLowerCase().replace(/[^a-z0-9]/g, "").trim() || "";

    const handwritingPenalty = Number(parsed.handwritingPenalty) || 0;

    const questions = (
        (parsed.questions as Record<string, unknown>[]) || []
    ).map((q: Record<string, unknown>, i: number) => {
        let status = (q.status as "Correct" | "Partial" | "Incorrect") || "Incorrect";
        let marks = Number(q.marks) || 0;
        const maxMarks = Number(q.maxMarks) || 1;
        const studentAnswer = (q.studentAnswer as string) || "";
        const correctAnswer = (q.correctAnswer as string) || "";
        const grammarPenalty = Number(q.grammarPenalty) || 0;

        // FORCE CORRECT if answers are strictly identical (ignoring case/punctuation)
        if (normalize(studentAnswer) === normalize(correctAnswer) && studentAnswer.length > 5) {
            console.log(`Force Correct applied for Q${q.questionNo}`);
            status = "Correct";
            marks = maxMarks; // Full marks for exact match
        }

        return {
            questionNo: (q.questionNo as string) || String(i + 1),
            maxMarks,
            marks,
            status,
            studentAnswer,
            correctAnswer,
            grammarPenalty,
            detailedExplanation:
                (q.explanation as string) || (q.detailedExplanation as string) || "",
            mistakeAnalysis:
                status === "Correct" ? "" : (q.explanation as string) || "",
            conceptsCovered: [] as string[],
        };
    });

    // Recalculate total to ensure consistency
    const questionsTotal = questions.reduce((sum, q) => sum + q.marks, 0);
    const finalTotal = Math.max(0, questionsTotal - handwritingPenalty);

    return {
        studentName: (parsed.studentName as string) || studentName,
        totalMarksObtained: finalTotal, // Authoritative total
        maxMarks: totalMarks,
        questions,
        overallSummary: (parsed.overallSummary as string) || `Scored ${finalTotal}/${totalMarks}`,
        strengthsAnalysis: "",
        improvementAreas: "",
        studyRecommendations: "",
        handwritingPenalty,
    };
}

// Main handler
// Main handler
// Main handler
// Main handler
Deno.serve(async (req) => {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    const supabase = getSupabaseClient();
    let body: GradingRequest | null = null;

    try {
        console.log(`Request received: ${req.method} ${req.url}`);

        // Manual Authorization Check with JWT Verification
        // We disable verify_jwt at the gateway level to verify the token manually and get better errors.
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            console.error("Missing Authorization header");
            return new Response(
                JSON.stringify({ error: "Missing Authorization header" }),
                { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        // Verify the JWT is valid using Supabase Auth
        const token = authHeader.replace('Bearer ', '');
        const supabaseAnon = createClient(
            Deno.env.get("SUPABASE_URL") ?? "",
            Deno.env.get("SUPABASE_ANON_KEY") ?? "",
            { global: { headers: { Authorization: authHeader } } }
        );

        const { data: { user }, error: authError } = await supabaseAnon.auth.getUser();

        if (authError || !user) {
            console.error("JWT verification failed:", authError?.message);
            return new Response(
                JSON.stringify({ error: `Unauthorized: ${authError?.message || "Invalid Token"}` }),
                { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        console.log(`User authenticated: ${user.id}`);

        // Parse body once
        body = await req.json();
        const { exam_id, student_id, student_name, submission_path } = body!;

        if (!exam_id || !student_id || !submission_path) {
            return new Response(
                JSON.stringify({
                    error: "Missing required fields: exam_id, student_id, submission_path",
                }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        console.log(`Starting grading for student ${student_id} on exam ${exam_id}`);

        // Update submission status to 'processing'
        await supabase
            .from("submissions")
            .update({ status: "processing", error_message: null })
            .eq("exam_id", exam_id)
            .eq("student_id", student_id);

        // Fetch exam details
        const { data: exam, error: examError } = await supabase
            .from("exams")
            .select("*")
            .eq("id", exam_id)
            .single();

        if (examError || !exam) {
            throw new Error(`Exam not found: ${examError?.message || "Unknown error"}`);
        }

        console.log(`Exam found: ${exam.name}, Total marks: ${exam.total_marks}`);

        // Fetch submission PDF as base64
        console.log(`Fetching PDF from: ${submission_path}`);
        const pdfBase64 = await fetchPdfAsBase64(supabase, submission_path);

        // Prepare content for AI
        const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

        // Add prompt
        const prompt = buildPrompt(exam as Exam, student_name, exam.total_marks);
        parts.push({ text: prompt });

        // Add student answer sheet PDF
        parts.push({ text: "\n\n=== STUDENT ANSWER SHEET ===" });
        parts.push({
            inlineData: {
                mimeType: "application/pdf",
                data: pdfBase64,
            },
        });

        // Add answer key if available
        if (exam.answer_key_url) {
            console.log("Loading answer key...");
            const answerKeyBase64 = await fetchAnswerKeyAsBase64(exam.answer_key_url);
            if (answerKeyBase64) {
                parts.push({ text: "\n\n=== ANSWER KEY ===" });
                parts.push({
                    inlineData: {
                        mimeType: "application/pdf",
                        data: answerKeyBase64,
                    },
                });
            }
        }

        // Call NVIDIA API
        console.log("Calling NVIDIA API for grading...");
        const apiKey = getNvdiaApiKey();
        const responseText = await callNvidiaApi(
            prompt,
            pdfBase64,
            exam.answer_key_url ? await fetchAnswerKeyAsBase64(exam.answer_key_url) : null,
            apiKey
        );

        console.log("AI response received, parsing results...");

        // Parse response
        const gradingResult = parseResponse(
            responseText,
            exam.total_marks,
            student_name
        );

        // Update submission with results
        const { error: updateError } = await supabase
            .from("submissions")
            .update({
                status: "graded",
                marks_obtained: gradingResult.totalMarksObtained,
                ai_response: gradingResult,
                graded_at: new Date().toISOString(),
                error_message: null,
            })
            .eq("exam_id", exam_id)
            .eq("student_id", student_id);

        if (updateError) {
            throw new Error(`Failed to update submission: ${updateError.message}`);
        }

        console.log(
            `Grading complete: ${gradingResult.totalMarksObtained}/${gradingResult.maxMarks}`
        );

        return new Response(
            JSON.stringify({
                success: true,
                result: gradingResult,
            }),
            {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
        console.error("Grading error:", errorMessage);

        // Try to update submission with error status
        try {
            // Safe to access body here because it's defined in outer scope
            if (body && body.exam_id && body.student_id) {
                await supabase
                    .from("submissions")
                    .update({
                        status: "error",
                        error_message: errorMessage,
                    })
                    .eq("exam_id", body.exam_id)
                    .eq("student_id", body.student_id);
            }
        } catch (dbError) {
            console.error("Failed to update error status in DB:", dbError);
        }

        return new Response(
            JSON.stringify({
                success: false,
                error: errorMessage,
            }),
            {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
