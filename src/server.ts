// A small HTTP server for the widget: POST /api/ask, GET /api/report, GET /widget.js.
//   ANTHROPIC_API_KEY=... KNOWLEDGE=examples/knowledge.json node --experimental-strip-types src/server.ts

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { KnowledgeBase } from './knowledge.ts';
import type { Source } from './knowledge.ts';
import { Assistant, claude } from './assistant.ts';
import { report } from './report.ts';

const PORT = Number(process.env.PORT ?? 3000);
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').filter(Boolean);
const REPORT_TOKEN = process.env.REPORT_TOKEN;

const sources = JSON.parse(readFileSync(process.env.KNOWLEDGE ?? 'examples/knowledge.json', 'utf8')) as Source[];
const assistant = new Assistant(new KnowledgeBase().add(...sources), claude(process.env.ANTHROPIC_API_KEY ?? ''));
const widget = readFileSync(new URL('../public/widget.js', import.meta.url));

const server = createServer(async (req, res) => {
  const origin = req.headers.origin ?? '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('vary', 'origin');
  }
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' }).end();
    } else if (req.method === 'GET' && req.url === '/widget.js') {
      res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'public, max-age=300' }).end(widget);
    } else if (req.method === 'POST' && req.url === '/api/ask') {
      const body = await readBody(req, 4_000);
      const question = String(JSON.parse(body).question ?? '').trim().slice(0, 500);
      if (!question) return send(res, 400, { error: 'question is required' });
      send(res, 200, await assistant.ask(question));
    } else if (req.method === 'GET' && req.url === '/api/report') {
      if (!REPORT_TOKEN || req.headers.authorization !== `Bearer ${REPORT_TOKEN}`) return send(res, 401, { error: 'unauthorised' });
      send(res, 200, report(assistant));
    } else {
      send(res, 404, { error: 'not found' });
    }
  } catch {
    send(res, 500, { error: 'something went wrong' });
  }
});

function send(res: import('node:http').ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
}

function readBody(req: import('node:http').IncomingMessage, limit: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (part) => {
      body += part;
      if (body.length > limit) reject(new Error('too large'));
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

server.listen(PORT, '127.0.0.1', () => console.log(`guru listening on http://127.0.0.1:${PORT}`));
