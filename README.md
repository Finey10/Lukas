# Lukas AI — Voice-First Visual Assistance

Lukas AI is a voice-first, mobile-first web application designed to help blind and low-vision users understand their surroundings using a smartphone or computer camera, Groq Vision AI (`qwen/qwen3.8-27b`), and browser speech interaction.

---

## 1. Prerequisites & System Requirements

Install the following before running the project:

1. **Node.js & npm**
   - **Node.js 20+** recommended (tested with Node.js `v22.19.0` and npm `11.15.0`).
   - Download from [https://nodejs.org/](https://nodejs.org/).
2. **Git** (for cloning and team branches)
   - Download from [https://git-scm.com/](https://git-scm.com/).
3. **Groq API Key**
   - Create a free or paid API key from [https://console.groq.com/](https://console.groq.com/) with access to `qwen/qwen3.8-27b`.
4. **Supported Browser & Hardware**
   - **Recommended browsers:** Google Chrome or Microsoft Edge (full support for `MediaDevices.getUserMedia`, `SpeechRecognition`, and `SpeechSynthesis`).
   - **Firefox / Safari / other browsers:** Camera capture and speech output (`SpeechSynthesis`) work where supported; if `SpeechRecognition` is unavailable, Lukas AI automatically switches to its typed-question fallback input.
   - **Hardware:** A working rear/front camera (or webcam) and microphone for voice questions.
   - **Secure Context:** Browser camera and Web Speech APIs require either `http://localhost` or an `https://` URL.

---

## 2. Project Dependencies

All JavaScript/TypeScript packages are listed in `package.json` and installed automatically with `npm install`:

### Runtime Dependencies
- `next` (`^16.5.1`) — Full-stack App Router framework and API routes
- `react` & `react-dom` (`^19.3.1`) — UI rendering
- `groq-sdk` (`^1.6.0`) — Official server-side Groq Vision SDK

### Development Dependencies
- `typescript` (`^5.8.3`), `@types/node`, `@types/react`, `@types/react-dom` — Type checking
- `tailwindcss` & `@tailwindcss/postcss` (`^4.3.5`) — Styling
- `eslint` (`^9.0.0`) & `eslint-config-next` (`16.5.1`) — Linting

> No separate Python backend, database, or authentication service is required.

---

## 3. Folder Structure (`cse`)

```text
cse/
├── frontend/                  # UI, React components, and browser hooks
│   ├── LukasAssistant.tsx     # Main voice & vision experience
│   ├── components/            # CameraView, ScanButton, VoiceButton, ResponsePanel,
│   │                          # AccessibilityControls, StatusIndicators, HeaderLogo,
│   │                          # ScreenReaderAnnouncer
│   └── hooks/                 # useCamera, useSpeechRecognition, useSpeechSynthesis
├── backend/                   # Server-side request validation & shared types
│   ├── analyzeHandler.ts      # POST /api/analyze validation & orchestration
│   └── types.ts               # Shared TypeScript interfaces
├── ai/                        # Groq Vision AI integration
│   ├── groq.ts                # Server-only Groq SDK client & error mapping
│   └── prompts.ts             # Lukas system prompt & intent instructions
├── src/app/                   # Thin Next.js App Router entrypoints (required by Next.js)
│   ├── page.tsx               # Renders frontend/LukasAssistant
│   ├── api/analyze/route.ts   # Exposes POST /api/analyze -> backend/analyzeHandler
│   ├── layout.tsx             # Root HTML layout & skip-to-controls link
│   ├── globals.css            # Dark navy & cyan theme tokens
│   └── icon.svg               # App favicon
├── .env.example               # Template for required environment variables
└── package.json               # Scripts and dependencies
```

---

## 4. Setup & Run Instructions

### Step 1: Clone the repository
```bash
git clone https://github.com/Finey10/Lukas.git
cd Lukas
```
*(If you already have the `cse` folder locally, open a terminal inside `cse`.)*

### Step 2: Install dependencies
```bash
npm install
```

### Step 3: Configure environment variables
Copy `.env.example` to `.env.local` in the project root (`cse/.env.local`):

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env.local
```

**macOS / Linux:**
```bash
cp .env.example .env.local
```

Open `.env.local` and set your real Groq API key:
```env
GROQ_API_KEY=your_actual_groq_api_key
GROQ_MODEL=qwen/qwen3.8-27b
```

> **Security Note:** Never prefix `GROQ_API_KEY` with `NEXT_PUBLIC_`, and never commit `.env.local` (it is ignored by `.gitignore`).

### Step 4: Start the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in Chrome or Edge.

### Step 5: Build & run in production mode (optional)
```bash
npm run build
npm run start
```

---

## 5. Available NPM Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Next.js development server on `http://localhost:3000` |
| `npm run build` | Builds the optimized production bundle |
| `npm run start` | Runs the production server after `npm run build` |
| `npm run typecheck` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Runs ESLint across the project |

---

## 6. How to Use Lukas AI

1. **Allow Camera & Microphone Permissions** when prompted by your browser.
2. **Capture or Frame a View:**
   - Use **Capture Image** to freeze a compressed JPEG preview (you can tap **Retake Image** anytime), or leave the live preview running.
   - Use **Stop Camera** / **Start Camera** to pause or resume the video feed.
3. **Choose an Action:**
   - **Scan Surroundings:** Describes visible objects, people, approximate `left` / `center` / `right` positions, and potential cautions.
   - **Read Text:** Extracts and reads legible signs, labels, or printed text aloud.
   - **Ask Lukas:** Tap to dictate a spoken question, review or edit the recognized text in the input box, and click **Send Question** (or type a question directly if voice input is unavailable).
4. **Voice Output & Accessibility:**
   - Responses speak automatically when **Auto-Speak Output** is ON.
   - Use **Repeat Response** / **Stop Speaking**, choose a browser voice in **Voice Preference**, or adjust **Text Size** (`Normal`, `Large`, `XL`) and **High-Contrast Borders**.

---

## 7. Team Branch Workflow

The GitHub repository includes 3 role branches synced with `main`:
- `frontend` — UI, components, accessibility, and camera/speech hooks
- `backend` — Request validation, error handling, and API types
- `ai` — Prompts and Groq Vision integration

To work on a branch:
```bash
git checkout frontend   # or backend / ai
git pull origin main
```

---

## 8. Troubleshooting

- **Camera says "Unavailable" or requires HTTPS:**
  - Use `http://localhost:3000` on your laptop, or deploy to an HTTPS host (e.g., Vercel) when testing from a smartphone. Opening the app over a plain `http://192.168.x.x` LAN IP will be blocked by mobile browsers because `MediaDevices` requires a secure context.
- **Voice input says "Unsupported":**
  - Switch to Chrome or Edge, or use the built-in editable text question box (**Send Question**).
- **`GROQ_API_KEY is missing or not configured`:**
  - Verify `.env.local` exists in the project root (`cse/.env.local`), contains a valid `GROQ_API_KEY`, and restart `npm run dev` or `npm run start`.
