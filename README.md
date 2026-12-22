<div align="center">

# Guru

### A website assistant in one script tag that tells you what it doesn't know

<img src="https://img.shields.io/badge/RAG-00897B?style=for-the-badge" alt="RAG"> <img src="https://img.shields.io/badge/Embeddings-1F2A44?style=for-the-badge" alt="Embeddings"> <img src="https://img.shields.io/badge/Next.js%2016-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16"> <img src="https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma"> <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">

<sub>AI-native product · retrieval-augmented assistant</sub>

</div>

---

## Overview

Most website chatbots fail silently: they guess, and nobody finds out. Guru answers from the site's own knowledge using retrieval-augmented generation, and its dashboard reports the two things owners actually need: the questions it could not answer, and how stale its knowledge has become.

## How it works

```mermaid
flowchart LR
  V["Visitor question"] --> W["Widget (one script tag)"]
  W --> R["Retrieve from knowledge base"]
  R --> A{"Good match?"}
  A -->|yes| ANS["Grounded answer"]
  A -->|no| GAP["Honest 'not sure' + logged gap"]
  GAP --> D["📊 Dashboard"]
  K[("Knowledge base")] --> R
  K -->|age of sources| D
```

## Highlights

- 🧩 **One script tag** to add it to any website.
- 📚 **Grounded answers** from the site's own content, not the model's guesses.
- 🕳️ **Gap report:** every question it could not answer, so owners know what to write next.
- ⏳ **Staleness report:** how old the knowledge is, so answers do not quietly go out of date.

## Samples

Selected modules and examples. Click to expand.

<details>
<summary><b>examples/embed.html</b> · How the widget is added to a site</summary>

```html
<!-- Add Guru to any page -->
<script src="https://guru.example.com/widget.js" data-site="your-site-id" defer></script>
```

</details>

<details>
<summary><b>examples/gap-report.json</b> · Example gap and staleness report</summary>

```json
{
  "period": "last 7 days",
  "questions": 1284,
  "answered": 1197,
  "unanswered": [
    { "question": "Do you ship to Canada?", "asked": 23 },
    { "question": "Is there a student discount?", "asked": 11 }
  ],
  "knowledge": { "sources": 48, "oldest_days": 212, "stale_sources": 6 }
}
```

</details>

## Run it

Node.js 22.6+, no dependencies. This repository holds the retrieval, answer and report core with a small HTTP server and the widget.

```bash
ANTHROPIC_API_KEY=... REPORT_TOKEN=... ALLOWED_ORIGINS=https://your-site.com npm start
npm test
```

| Path | What it is |
|---|---|
| [`src/knowledge.ts`](src/knowledge.ts) | Chunking and BM25 retrieval |
| [`src/assistant.ts`](src/assistant.ts) | Answers only on a good match, otherwise says so and logs the gap |
| [`src/report.ts`](src/report.ts) | Gap and staleness report |
| [`public/widget.js`](public/widget.js) | The one-script-tag widget |

---

<div align="center">

<sub>This repository holds the core design, documentation and selected modules. The full system runs in a private repository.</sub><br>
<sub>Built by <a href="https://github.com/vikasappdeft-afk">Vikas Kumawat</a> · AI Innovation and Engineering Lead</sub>

</div>
