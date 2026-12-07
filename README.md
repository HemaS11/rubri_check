# RubriCheck — Rubric-Based Answer Feedback Assistant for Faculty

**RubriCheck** is a calm, boutique faculty studio for rubric-grounded student answer evaluation. Organize courses cleanly with **Subjects** history, generate evidence-quoted draft assessments and self-corrections, retain final faculty grading authority via per-criterion overrides and verification stamps, run batch calibration and style-bias audits, and export readable **Class Results PDFs** and **Evaluation Records PDFs**.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6
- **Styling & Motion**: Tailwind CSS v4, Framer Motion (`prefers-reduced-motion` aware)
- **Charts & PDF**: Recharts, `pdfjs-dist`, Lucide React
- **Routing**: React Router DOM v7
- **LLM Integration**: Google Gemini API (`gemini-3.5-flash-lite` with automatic Flash fallback on 404 and exponential backoff on 429/503) + offline deterministic **Demo Mode**

---

## Quick Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure optional Gemini API key (Live Mode)**
   Demo Mode works out of the box with zero API key. To enable Live Mode against Google Gemini:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set your key:
   ```env
   VITE_GEMINI_API_KEY=your_gemini_api_key_here
   ```
   Use the **Test API connection** button in the top bar (or Prompt Lab) to verify connectivity. Every result clearly displays a **`Live (Gemini)`** or **`Demo (mock)`** provenance badge.
   > `.env` is ignored by Git in `.gitignore`—never commit API keys.

3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

4. **Production build & Headless Playwright Verification**
   ```bash
   npm run build
   node scripts/smoke-test.mjs
   ```

---

## Privacy, Local Persistence & Multimodal Inputs

- **Browser-Local Unified Store (`evaluations`)**: Every evaluation record, session, rubric, prompt version, and batch run is stored **in this browser only** (`localStorage`). Nothing is preloaded automatically; existing legacy keys are safely migrated once without deleting old keys, and quota errors trigger a toast alert.
- **Subjects & Safe Migration (`/subjects`, `/subjects/:id`)**: Switch active subjects from the top bar Blush chip (`+ New subject`, search, remember last active subject). All existing prior records migrate safely into **"General"** (renamable to *Java*, etc., or movable per row / bulk via **Move to subject**). Every view—Dashboard, Rubric Builder, Evaluate, Batch Test, Bias Check, Project Report, Class Results, and Records PDF—reads strictly from the active subject, while past subjects open read-only until you click **Edit / Continue this subject**.
- **Archival Records PDF & CSV**: Download **Records PDF** regularly from Batch Test or Saved Records for readable archival copies (choose **This subject**, **All subjects**, or **A past session**, plus toggles for answers, corrections, and unverified rows). PDF is for reading and printing; use **Download CSV/Excel** and **Import from CSV** (including the **Subject** column) to re-import marks or student rows.
- **Media Privacy**: Uploaded images and PDFs are sent to the Gemini API for transcription when using Live Mode and are **never** saved in `localStorage`. Only confirmed text, marks, and faculty-approved corrections are stored.
- **Input Modes**: Type answers directly, capture via rear camera (**Take photo**), or upload **JPG/PNG/WEBP** images and **PDF** scripts (up to `10 MB`; images compressed client-side to `≤1600px`). Multi-page PDFs support *"one answer per page"* with per-thumbnail **Roll No** and **Student Name** inputs plus **Confirm transcription** review.
- **Known Limitation**: Handwriting recognition can misread words; low-legibility scans automatically flag `Needs faculty review` and surface a warning notice on student feedback sheets.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+Enter` / `Cmd+Enter` | Run **Evaluate Answer** on the Evaluate page |
| `Esc` | Close active drawers or modals (Prompt Lab, Camera Capture) |

---

## Core Faculty Workflow

1. **Evaluate (`/evaluate`)**
   - Enter optional **Roll No** and **Student Name**, choose an input mode (**Type**, **Take photo**, **Upload image**, or **Upload PDF**), and click **Evaluate Answer** (or `Ctrl+Enter`).
   - Every evaluation automatically saves to (or updates in place without duplicating in) the unified Batch Test store under the active session, showing a **Saved to Batch Test** toast with a direct link.
   - Review quoted evidence, self-correction drafts (*What was missing*, *How to fix*, *Example hint*, or *Well done* strengths), edit/delete/add corrections as needed, and optionally run the **3× Consistency Test**.

2. **Verify (`/evaluate` or `/batch`)**
   - Click **Approve Draft** or override criterion marks to apply the **"Verified by faculty"** stamp.
   - Verification automatically sets the record's **Teacher mark** to the faculty-verified final total and unlocks its approved self-corrections for student distribution. Unverified rows strictly display `"Pending faculty review"` / `"AI draft - not verified"`.

3. **Batch Test & Saved Records (`/batch`)**
   - Displays every saved student evaluation for the active session (`N students evaluated`), or an empty state (*"No evaluations yet"*) with shortcuts to **Evaluate**, **Import CSV** (`Roll No, Name, Answer, Teacher Mark` for any number of rows), or **Load sample set (15)** / **Remove sample rows**.
   - Filter by status or search by Roll No / Name, run **Run all** on unscored rows (with configurable throttle delay and retries) or **Re-run** individual rows, inspect the **Teacher-vs-AI Agreement Matrix** and **Run History Comparison** (computed solely from teacher-marked rows), and export CSV.
   - Manage **Sessions** (editable names, **Start new session**), browse **Saved Records** by date/question/status/session, and monitor browser storage usage.

4. **Class Results PDF (`/class-results`)**
   - Choose a session, set **Faculty Name** and **Class / Section**, toggle **Summary only / Summary + Individual sheets / Individual sheets only**, and optionally toggle **Include unverified**.
   - Click **Generate Class Results PDF** (`Save as PDF`) for one-page-per-student **Individual Feedback Sheets** (with verified stamp, criterion breakdown, *What to correct*, *Strengths*, faculty comment, and low-legibility scan alerts) or **Export CSV/Excel**.

5. **Records PDF Archive, Fairness & Governance (`/records-pdf`, `/bias`, `/responsible-ai`, `/report`)**
   - Download the **Records PDF** regularly to save an A4, paginated archive of evaluations (stored in this browser only), test style invariance in **Bias Check**, review governance commitments in **Responsible AI**, and print the unified **Project Report** (`/report`).
