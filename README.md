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

## 🏗️ Architecture

PaperChecker follows a modern serverless architecture:

1.  **Frontend (Angular 18)**:
    -   Handles user interaction, file uploads, and state management (Signals).
    -   Communicates directly with Supabase for data persistence and real-time updates.
2.  **Backend (Supabase)**:
    -   **PostgreSQL**: Stores relational data (Classes, Students, Exams, Submissions).
    -   **Storage**: Securely hosts PDF files (Question Papers, Answer Keys, Student Submissions).
    -   **Auth**: Manages teacher authentication (via Google OAuth).
    -   **Realtime**: Pushes grading status updates to the frontend instantly.
3.  **AI Orchestration (Supabase Edge Functions)**:
    -   **`grade-submission`**: A Deno-based serverless function that acts as the bridge between the database and the AI model.
    -   It fetches the submission and answer key, constructs a prompt, and sends it to the Gemini API.
4.  **AI Engine (Google Gemini)**:
    -   Analyzes the student's answer sheet text against the answer key.
    -   Returns a structured JSON response with marks, feedback, and analysis.

---

## 📂 Project Structure

```
src/
├── app/
│   ├── core/               # Core singleton services, guards, and models
│   │   ├── guards/         # Route guards (Auth, Public)
│   │   ├── models/         # TypeScript interfaces (Data Models)
│   │   └── services/       # Business logic (Supabase, Grading, PDF, etc.)
│   ├── features/           # Feature modules (Lazy loaded)
│   │   ├── auth/           # Login components
│   │   ├── classes/        # Class management
│   │   ├── dashboard/      # Main teacher dashboard
│   │   └── exams/          # Exam creation and grading views
│   └── shared/             # Reusable UI components
├── environments/           # Environment configuration (API keys)
└── assets/                 # Static assets (images, fonts)
supabase/
├── functions/              # Edge Functions source code
│   └── grade-submission/   # AI Grading logic
└── migrations/             # Database schema definitions
```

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
Create a `src/environments/environment.ts` (and `.prod.ts` for production) with your Supabase credentials:

```typescript
export const environment = {
  production: false,
  supabase: {
    url: 'YOUR_SUPABASE_URL',
    anonKey: 'YOUR_SUPABASE_ANON_KEY'
  }
};
```

### 3. Supabase Setup
- Initialize Supabase locally or link to a cloud project.
- Deploy the database schema located in `supabase/migrations/`.
- Deploy Edge Functions:
  ```bash
  supabase functions deploy grade-submission
  ```
- Set secret for Edge Function (Critical for AI to work):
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
