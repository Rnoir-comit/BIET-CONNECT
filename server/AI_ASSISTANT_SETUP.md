# BIET CONNECT backend and AI assistant

## Backend setup

1. Install dependencies from the backend directory:

   ```bash
   cd server
   npm install
   ```

2. Copy `.env.example` to `.env` inside the `server` directory.
3. Set `MONGO_URI` and `JWT_SECRET`.
4. Set `GROQ_API_KEY` and, if needed, `GROQ_MODEL`.
5. Start the server:

   ```bash
   npm start
   ```

The server loads environment variables from `server/.env`.

## AI provider

The chat endpoint uses Groq's OpenAI-compatible chat completions API. Create an API key in the Groq Console and store it only as a backend environment variable. Never put it in `index.html`, frontend JavaScript, or a committed file.

The default model is `openai/gpt-oss-20b`. Model availability and free-tier limits are controlled by Groq and can change; check the provider dashboard before deployment.

## Chat endpoints

- `POST /api/chat` — accepts `{ "message": "...", "history": [] }` and returns `{ "answer": "...", "sources": [] }`.
- `GET /api/chat/health` — reports whether the AI key and optional web-search setting are configured. It does not expose credentials.

The assistant receives a limited set of recent BIET notices from MongoDB as context. It is instructed not to invent official dates, fees, or policies.

## Optional live web search

Live web search is disabled unless `SEARXNG_URL` is configured. Set it to the base URL of a SearXNG instance that you operate or trust. For questions that appear time-sensitive, the backend queries its `/search` JSON endpoint and supplies a small set of results to the model. If no search service is configured or it is unavailable, the assistant must be transparent that current information could not be verified.

A local SearXNG instance still needs internet access to query external search engines. This option is not a guarantee of unrestricted or always-available search.

## Deployment checklist

Configure these variables in the backend hosting dashboard (not in the frontend hosting project):

- `MONGO_URI`
- `JWT_SECRET`
- `GROQ_API_KEY`
- `GROQ_MODEL` (optional; defaults to `openai/gpt-oss-20b`)
- `SEARXNG_URL` (optional)

After deployment, verify:

- `GET /api/chat/health` reports `configured: true`.
- A normal chat prompt returns an answer.
- A time-sensitive question returns source links only when SearXNG is configured and returns results.
- Invalid and oversized prompts receive a clear 4xx response.

The current in-memory request limiter is per server process. For a multi-instance production deployment, replace it with a shared rate limiter such as Redis.


## BIET knowledge base

The assistant also loads a small curated knowledge base from `server/data/bietKnowledge.js`. It contains introductory information transcribed from official BIET pages, with a source URL attached to every topic. The chat route retrieves the most relevant topics for each question and supplies them to Groq alongside recent database notices.

This is a curated starter set, not a full-site crawler. Review the linked official pages periodically and update the knowledge records when BIET publishes changes. Do not use this snapshot as the authority for current fees, admission-year seat matrices, cutoffs, office holders, or live schedules; verify those against the latest official notice or office.
