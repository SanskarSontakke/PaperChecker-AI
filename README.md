# 📄 PaperChecker - AI-Powered Automated Paper Grading

PaperChecker is a modern, high-performance web application designed to streamline the examination and grading process using cutting-edge AI. It automates the evaluation of student submissions, provides professional PDF reports, and offers real-time insights into classroom performance.

---

## 🚀 Key Features

- **🤖 AI-Powered Grading**: Leverages Gemini AI (Gemma 3) to evaluate student answer sheets against provided answer keys with semantic understanding.
- **📄 Advanced PDF Processing**: 
  - Automated extraction of student answers from uploaded PDFs.
  - Generation of premium, professional grading reports for students.
- **⏱️ Real-time Synchronization**: Built-in real-time status updates for grading progress using Supabase Realtime.
- **📊 Classroom Management**: Manage classes, students, and exams in a structured dashboard.
- **🔍 Granular Feedback**: Detailed breakdown of marks, status (Correct/Partial/Incorrect), and AI-generated performance summaries.
- **✍️ Handwriting & Grammar Analysis**: Dedicated checks for legibility and grammatical accuracy with optional mark deductions.

---

## 🛠️ Tech Stack

- **Frontend**: [Angular 18](https://angular.dev/) (Signals, Standalone Components, SCSS)
- **Backend as a Service**: [Supabase](https://supabase.com/)
  - **Database**: PostgreSQL with Row Level Security (RLS)
  - **Auth**: Secure user authentication
  - **Storage**: PDF submission and answer key hosting
  - **Edge Functions**: Deno-based serverless functions for AI orchestration
- **AI Core**: [Gemini AI (Google Generative AI)](https://ai.google.dev/)
- **PDF Core**: [jsPDF](https://github.com/parallax/jsPDF) & [pdfjs-dist](https://github.com/mozilla/pdf.js)

---

## 📦 Installation & Setup

### Prerequisites
- Node.js (v18+)
- Angular CLI (`npm install -g @angular/cli`)
- Supabase CLI (`npm install -g supabase`)

### 1. Clone & Install
```bash
git clone <repository-url>
cd PaperChecker
npm install
```

### 2. Environment Configuration
Create a `src/environments/environment.ts` (and `.prod.ts`) with your Supabase credentials:
```typescript
export const environment = {
  production: false,
  supabaseUrl: 'YOUR_SUPABASE_URL',
  supabaseKey: 'YOUR_SUPABASE_ANON_KEY',
  geminiApiKey: 'YOUR_GEMINI_API_KEY'
};
```

### 3. Supabase Setup
- Initialize Supabase locally or link to a cloud project.
- Deploy the database schema located in `supabase/migrations/`.
- Deploy Edge Functions:
  ```bash
  supabase functions deploy grade-submission
  ```
- Set secret for Edge Function:
  ```bash
  supabase secrets set GEMINI_API_KEY=your_api_key
  ```

---

## 🛤️ Roadmap

- [ ] **Bulk Import**: Support for uploading entire class submissions in a single folder.
- [ ] **Manual Overrides**: Ability for teachers to manually adjust AI-assigned marks.
- [ ] **Advanced Analytics**: Visual charts for class-wide performance trends.
- [ ] **Multiple AI Models**: Support for configuring different Gemini or OpenAI models per exam.

---

## 👨‍💻 Development

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## 🔨 Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

