import { Injectable } from '@angular/core';
import jsPDF from 'jspdf';
import { GradingResult, Student, Exam } from '../models';

/**
 * Service responsible for generating PDF reports of grading results.
 * Uses jsPDF to create a professional-looking report card.
 */
@Injectable({
    providedIn: 'root'
})
export class PdfService {

    /**
     * Generates and downloads a PDF report for a student's graded submission.
     * The PDF includes:
     * - Header with branding and date
     * - Score card with percentage and progress bar
     * - Overall performance summary
     * - Detailed question-by-question breakdown
     * - Footer with page numbers
     *
     * @param student The student object
     * @param exam The exam object
     * @param result The grading result containing scores and feedback
     */
    generateReport(student: Student, exam: Exam, result: GradingResult): void {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.width;
        const pageHeight = doc.internal.pageSize.height;
        const margin = 10;
        const contentWidth = pageWidth - (margin * 2);
        let yPos = 0;
        let pageNum = 1;

        // Modern Color Palette
        const colors = {
            primary: [79, 70, 229], // Indigo 600
            secondary: [100, 116, 139], // Slate 500
            success: [16, 185, 129], // Emerald 500
            warning: [245, 158, 11], // Amber 500
            error: [244, 63, 94], // Rose 500
            dark: [15, 23, 42], // Slate 900
            light: [248, 250, 252], // Slate 50
            white: [255, 255, 255],
            border: [148, 163, 184] // Slate 400
        };

        const addHeader = (): number => {
            // White background with bottom border
            doc.setFillColor(255, 255, 255);
            doc.rect(0, 0, pageWidth, 20, 'F');
            doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2]);
            doc.setLineWidth(0.5);
            doc.line(0, 20, pageWidth, 20);

            // Branding
            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(colors.primary[0], colors.primary[1], colors.primary[2]);
            doc.text('PaperChecker', margin, 14);

            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(colors.secondary[0], colors.secondary[1], colors.secondary[2]);
            doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - margin, 14, { align: 'right' });

            return 28;
        };

        const addFooter = () => {
            doc.setFontSize(8);
            doc.setTextColor(colors.secondary[0], colors.secondary[1], colors.secondary[2]);
            doc.text(`Page ${pageNum} • ${student.name} • ${exam.name}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
        };

        const checkPage = (needed: number): number => {
            if (yPos + needed > pageHeight - 15) {
                addFooter();
                doc.addPage();
                pageNum++;
                return addHeader();
            }
            return yPos;
        };

        // Initialize Page 1
        yPos = addHeader();

        // --- SCORE CARD ---
        const pct = (result.totalMarksObtained / result.maxMarks) * 100;
        const scoreColor = pct >= 80 ? colors.success : pct >= 50 ? colors.warning : colors.primary; // Falling back to primary instead of red for <50 to be less harsh, or maybe warning. Let's stick to simple logic.
        const scoreColorFinal = pct >= 70 ? colors.success : pct >= 40 ? colors.warning : colors.error;

        // Card BG
        doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2]);
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(margin, yPos, contentWidth, 35, 2, 2, 'FD');

        // Score Text
        doc.setFontSize(28);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(scoreColorFinal[0], scoreColorFinal[1], scoreColorFinal[2]);
        doc.text(`${pct.toFixed(1)}%`, margin + 10, yPos + 18);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(colors.secondary[0], colors.secondary[1], colors.secondary[2]);
        doc.text(`Score: ${result.totalMarksObtained} / ${result.maxMarks}`, margin + 10, yPos + 26);

        // Progress Bar
        const barWidth = contentWidth - 80;
        const barStart = margin + 60;
        const filledWidth = (barWidth * pct) / 100;

        // Bar Background
        doc.setFillColor(colors.light[0], colors.light[1], colors.light[2]);
        doc.roundedRect(barStart, yPos + 10, barWidth, 6, 3, 3, 'F');

        // Bar Fill
        doc.setFillColor(scoreColorFinal[0], scoreColorFinal[1], scoreColorFinal[2]);
        if (pct > 0) {
            doc.roundedRect(barStart, yPos + 10, filledWidth, 6, 3, 3, 'F');
        }

        // Student & Exam Details (Bottom of card)
        doc.setFontSize(9);
        doc.setTextColor(colors.dark[0], colors.dark[1], colors.dark[2]);
        doc.text(`Student: ${student.name} (${student.roll_number})`, margin + 60, yPos + 24);
        doc.text(`Exam: ${exam.name}`, margin + 60, yPos + 29);

        // Show penalty if defined (even if 0, for verification)
        if (result.handwritingPenalty !== undefined && result.handwritingPenalty !== null) {
            doc.setFontSize(9);
            doc.setTextColor(colors.error[0], colors.error[1], colors.error[2]);
            doc.text(`Handwriting Penalty: -${result.handwritingPenalty}`, margin + 60, yPos + 34);
        }



        yPos += 45;

        // --- OVERALL SUMMARY ---
        if (result.overallSummary) {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(colors.dark[0], colors.dark[1], colors.dark[2]);
            doc.text('Performance Summary', margin, yPos);
            yPos += 6;

            doc.setFillColor(colors.light[0], colors.light[1], colors.light[2]);
            doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2]);
            doc.roundedRect(margin, yPos, contentWidth, 20, 1, 1, 'FD'); // Initial height, will redraw if needed

            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(colors.secondary[0], colors.secondary[1], colors.secondary[2]);

            const summaryLines = doc.splitTextToSize(result.overallSummary, contentWidth - 10);
            const summaryHeight = (summaryLines.length * 4) + 6;

            // Redraw rect with correct height
            doc.setFillColor(colors.light[0], colors.light[1], colors.light[2]);
            doc.roundedRect(margin, yPos, contentWidth, summaryHeight, 1, 1, 'FD');

            doc.text(summaryLines, margin + 5, yPos + 6);
            yPos += summaryHeight + 10;
        }

        // --- QUESTIONS HEADER ---
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(colors.dark[0], colors.dark[1], colors.dark[2]);
        doc.text('Question Breakdown', margin, yPos);
        yPos += 8;

        // --- QUESTIONS LOOP ---
        result.questions.forEach((q, index) => {
            // Calculate height estimate (approximate)
            const studentAnsLines = doc.splitTextToSize(q.studentAnswer || '-', contentWidth - 25);
            const correctAnsLines = doc.splitTextToSize(q.correctAnswer || '-', contentWidth - 25);

            let cardHeight = 18; // Base header + padding
            cardHeight += (studentAnsLines.length * 4) + 6;
            cardHeight += (correctAnsLines.length * 4) + 4;

            yPos = checkPage(cardHeight + 5);

            // Card Container
            doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2]);
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(margin, yPos, contentWidth, cardHeight, 1, 1, 'FD');

            // Q Header
            // Status Pill
            const statusColor = q.status === 'Correct' ? colors.success : q.status === 'Partial' ? colors.warning : colors.error;

            // Question Number
            doc.setFontSize(9);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(colors.dark[0], colors.dark[1], colors.dark[2]);
            doc.text(`Question ${q.questionNo}`, margin + 5, yPos + 7);

            // Marks
            doc.setTextColor(colors.secondary[0], colors.secondary[1], colors.secondary[2]);
            doc.setFont('helvetica', 'normal');

            let marksText = `${q.marks} / ${q.maxMarks} Marks`;
            if (q.grammarPenalty && q.grammarPenalty > 0) {
                doc.setTextColor(colors.error[0], colors.error[1], colors.error[2]);
                marksText += ` (Grammar: -${q.grammarPenalty})`;
            }
            doc.text(marksText, pageWidth - margin - 5, yPos + 7, { align: 'right' });

            // Status Badge (drawn relative to Q Number)
            const badgeWidth = 18;
            const badgeX = margin + 30; // offset from "Question X"
            doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
            doc.roundedRect(badgeX, yPos + 2.5, badgeWidth, 5, 1.5, 1.5, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(6);
            doc.setFont('helvetica', 'bold');
            doc.text(q.status.toUpperCase(), badgeX + (badgeWidth / 2), yPos + 6, { align: 'center' });

            // Line separation
            let innerY = yPos + 12;
            doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2]);
            doc.setLineWidth(0.1); // thinner line
            doc.line(margin + 2, innerY - 3, pageWidth - margin - 2, innerY - 3);

            // Student Answer
            doc.setFontSize(7);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(colors.secondary[0], colors.secondary[1], colors.secondary[2]);
            doc.text('YOUR ANSWER', margin + 5, innerY);
            innerY += 3.5;
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(colors.dark[0], colors.dark[1], colors.dark[2]);
            doc.text(studentAnsLines, margin + 5, innerY);
            innerY += (studentAnsLines.length * 4) + 4;

            // Correct Answer
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(colors.success[0], colors.success[1], colors.success[2]);
            doc.text('CORRECT ANSWER', margin + 5, innerY);
            innerY += 3.5;
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(colors.dark[0], colors.dark[1], colors.dark[2]);
            doc.text(correctAnsLines, margin + 5, innerY);

            yPos += cardHeight + 4;
        });

        addFooter();

        // Save
        const filename = `${student.name.replace(/\s+/g, '_')}_Report.pdf`;
        doc.save(filename);
    }
}
