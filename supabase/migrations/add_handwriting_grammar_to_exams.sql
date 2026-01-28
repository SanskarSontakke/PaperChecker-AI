-- Add handwriting and grammar penalty columns to exams table

ALTER TABLE exams 
ADD COLUMN handwriting_check BOOLEAN DEFAULT false,
ADD COLUMN handwriting_max_marks INTEGER DEFAULT 0,
ADD COLUMN grammar_check BOOLEAN DEFAULT false,
ADD COLUMN grammar_max_marks INTEGER DEFAULT 0;
