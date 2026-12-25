// BidCity MCP: a local stdio bridge to the hosted BidCity MCP server.
// It reads JSON-RPC messages from stdin (one per line), forwards each one to
// https://bid.aieo.tw/mcp over Streamable HTTP, and writes the replies to stdout.
// No dependencies, no API key, read-only tools. Node.js 18 or later.

import { createInterface } from 'node:readline';

const ENDPOINT = process.env.BIDCITY_MCP_URL || 'https://bid.aieo.tw/mcp';
const VERSION = '0.1.0';

let sessionId = null;
let protocolVersion = null;
let queue = Promise.resolve();

function write(message) {
  process.stdout.write(JSON.stringify(message) + '\n');
}

function log(text) {
  process.stderr.write(`[bidcity-mcp] ${text}\n`);
}

function errorReply(id, code, message) {
  if (id === undefined || id === null) return;
  write({ jsonrpc: '2.0', id, error: { code, message } });
}

function idsOf(message) {
  const list = Array.isArray(message) ? message : [message];
  return list.filter((m) => m && m.id !== undefined && m.id !== null).map((m) => m.id);
}

function remember(reply) {
  const list = Array.isArray(reply) ? reply : [reply];
  for (const m of list) {
    const v = m && m.result && m.result.protocolVersion;
    if (typeof v === 'string') protocolVersion = v;
  }
}

function emit(reply) {
  remember(reply);
  if (Array.isArray(reply)) reply.forEach(write);
  else write(reply);
}

export function parseEventStream(text) {
  const out = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
      .join('\n');
    if (!data.trim()) continue;
    try {
      out.push(JSON.parse(data));
    } catch {
      log('skipped an event that was not JSON');
    }
  }
  return out;
}

async function forward(line) {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  const ids = idsOf(message);
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'user-agent': `bidcity-mcp/${VERSION}`,
  };
  if (sessionId) headers['mcp-session-id'] = sessionId;
  if (protocolVersion) headers['mcp-protocol-version'] = protocolVersion;

  let res;
  try {
    res = await fetch(ENDPOINT, { method: 'POST', headers, body: line });
  } catch (e) {
    log(`network error: ${e && e.message ? e.message : e}`);
    ids.forEach((id) => errorReply(id, -32603, `Cannot reach BidCity MCP at ${ENDPOINT}`));
    return;
  }

  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionId = sid;
  if (res.status === 202 || res.status === 204) return;

  const type = res.headers.get('content-type') || '';
  const text = await res.text();

  if (!res.ok) {
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (parsed && (parsed.jsonrpc || Array.isArray(parsed))) {
      emit(parsed);
      return;
    }
    ids.forEach((id) => errorReply(id, -32603, `BidCity MCP returned HTTP ${res.status}`));
    return;
  }

  if (type.includes('text/event-stream')) {
    parseEventStream(text).forEach(emit);
    return;
  }
  if (!text.trim()) return;
  try {
    emit(JSON.parse(text));
  } catch {
    ids.forEach((id) => errorReply(id, -32603, 'BidCity MCP returned a reply that was not JSON'));
  }
}

export function main() {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (raw) => {
    const line = raw.trim();
    if (!line) return;
    queue = queue.then(() => forward(line)).catch((e) => log(String(e)));
  });
  rl.on('close', () => {
    queue.then(() => process.exit(0));
  });
}

