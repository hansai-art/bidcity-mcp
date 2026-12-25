import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseEventStream } from '../lib/bridge.js';

const BIN = fileURLToPath(new URL('../bin/bidcity-mcp.js', import.meta.url));

test('parseEventStream reads JSON-RPC messages from SSE', () => {
  const sse = 'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"ok":true}}\n\n: ping\n\ndata: {"jsonrpc":"2.0","id":2,\ndata: "result":{}}\n\n';
  const out = parseEventStream(sse);
  assert.equal(out.length, 2);
  assert.equal(out[0].id, 1);
  assert.equal(out[1].id, 2);
});

function mockServer() {
  const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const msg = JSON.parse(body);
      seen.push({ msg, headers: req.headers });
      if (msg.id === undefined) {
        res.writeHead(202);
        res.end();
        return;
      }
      if (msg.method === 'initialize') {
        res.writeHead(200, { 'content-type': 'application/json', 'mcp-session-id': 'sess-1' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'mock', version: '1' } } }));
        return;
      }
      if (msg.method === 'tools/list') {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.end(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { tools: [{ name: 'search_tenders' }] } })}\n\n`);
        return;
      }
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('boom');
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, seen, url: `http://127.0.0.1:${server.address().port}/mcp` })));
}

test('bridge forwards requests, keeps the session, skips notifications and reports HTTP errors', async () => {
  const { server, seen, url } = await mockServer();
  const child = spawn(process.execPath, [BIN], { env: { ...process.env, BIDCITY_MCP_URL: url }, stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  const lines = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'x' } },
  ];
  child.stdin.write(lines.map((l) => JSON.stringify(l)).join('\n') + '\nnot json\n');
  child.stdin.end();
  await new Promise((resolve) => child.on('exit', resolve));
  server.close();

  const replies = out.trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(replies.map((r) => r.id), [1, 2, 3, null]);
  assert.equal(replies[0].result.protocolVersion, '2025-06-18');
  assert.equal(replies[1].result.tools[0].name, 'search_tenders');
  assert.equal(replies[2].error.code, -32603);
  assert.equal(replies[3].error.code, -32700);
  assert.equal(seen[0].headers['mcp-session-id'], undefined);
  assert.equal(seen[1].headers['mcp-session-id'], 'sess-1');
  assert.equal(seen[2].headers['mcp-protocol-version'], '2025-06-18');
  assert.equal(seen.length, 4);
});
