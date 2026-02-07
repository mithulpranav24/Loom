# Loom

**Weave smarter comments. Stop the echo.**

Loom is a browser extension powered by **Gemini 3** that acts as a "pre-flight check" for your online discourse. Before you post a comment on YouTube or Reddit, Loom cross-references your draft against the existing thread and page context to ensure you aren't just repeating what has already been said.

---

## The Problem
Internet comment sections are often filled with the same questions and redundant observations. Users waste time asking questions that were answered 10 minutes ago, and valuable insights get buried under the "noise."

## Solution: Loom
Loom ends the cycle of repetitive comments. It monitors your typing in real-time and, upon request, uses AI to:
- **Detect Redundancy:** Identifies if your question or point has already been addressed in the thread.
- **Contextual Awareness:** Understands the YouTube video description or Reddit post body to ensure relevancy.
- **AI-Driven Refinement:** Suggests ways to reframe your question or comment to make it more impactful and unique.
- **Interactive Chat:** Allows you to chat directly with the thread context via Gemini 3 to find specific answers without scrolling.

---

## Tech Stack
- **AI Engine:** Google Gemini 3 (Flash Preview with Medium Thinking Level)
- **Backend:** FastAPI (Python)
- **Frontend:** JavaScript (Manifest V3 Browser Extension)
- **APIs:** YouTube Data API v3, Reddit JSON API

---

## Project Structure
```text
Loom/
├── extension/             # Browser Extension Files
│   ├── content.js         # Core logic & UI Injection
│   ├── manifest.json      # Extension Metadata
│   └── popup.html         # Extension Info UI
│   
└── backend/               # Python Backend
    ├── main.py            # FastAPI Server & Gemini Logic
    └── .env               # API Keys (Not tracked in Git)
```

---

## Installation & Setup

### 1. Backend Setup
1. **Clone the repo:**
   ```bash
   git clone https://github.com/mithulpranav24/Loom.git
   cd Loom/backend
   ```
2. **Install dependencies:**
   ```bash
   pip install fastapi uvicorn requests google-genai google-api-python-client python-dotenv
   ```
3. **Configure Environment:**
   Create a `.env` file in the `backend` folder:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   YOUTUBE_API_KEY=your_youtube_api_key_here
   ```
4. **Run the Server:**
   ```bash
   python main.py
   ```
5. **Expose with ngrok:**
   ```bash
   ngrok http 8000
   ```
   *Copy the `https` URL from ngrok and paste it into the `BACKEND_URL` constant at the top of `extension/content.js`.*

---

### 2. Extension Setup
1. Open Chrome or Edge and go to `chrome://extensions/`.
2. Turn on **Developer Mode** (top right).
3. Click **Load unpacked**.
4. Select the `extension` folder from your local `Loom` directory.
5. Head over to any YouTube video or Reddit thread and start typing a comment!

---

