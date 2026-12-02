// A stand-in MCP server for TwinStudio's plugin tests. Started as a program, it speaks JSON-RPC 2.0 over stdio, one
// message per line; test/plugins.test.mjs also imports answer() to serve the same tools over HTTP in-process.
// Tools: echo and add, and a few that help the tests: argv (its own arguments), env (the names of its environment
// variables), sleep (waits), big (a long text) and crash (exits at once).
import { fileURLToPath } from 'node:url';

export const tools = [
  { name: 'echo', description: 'Returns the text it is given.', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  { name: 'add', description: 'Adds two numbers.', inputSchema: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } }, required: ['a', 'b'] } },
  { name: 'argv', description: 'Returns the arguments the server was started with.', inputSchema: { type: 'object', properties: {} } },
  { name: 'env', description: 'Returns the names of the environment variables the server sees.', inputSchema: { type: 'object', properties: {} } },
  { name: 'sleep', description: 'Waits.', inputSchema: { type: 'object', properties: { ms: { type: 'number' } } } },
  { name: 'big', description: 'Returns a long text.', inputSchema: { type: 'object', properties: { size: { type: 'number' } } } },
  { name: 'crash', description: 'Stops the server.', inputSchema: { type: 'object', properties: {} } },
];
const text = (value) => ({ content: [{ type: 'text', text: String(value) }] });

// The answer to one message, or undefined for a notification. onCrash is called for the crash tool.
export async function answer(message, { onCrash = () => process.exit(3) } = {}) {
  if (!message || message.jsonrpc !== '2.0' || message.id === undefined) return undefined;
  const reply = (result) => ({ jsonrpc: '2.0', id: message.id, result });
  const fail = (code, text) => ({ jsonrpc: '2.0', id: message.id, error: { code, message: text } });
  switch (message.method) {
    case 'initialize': return reply({ protocolVersion: message.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'standin-mcp', version: '1.0.0' } });
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools });
    case 'tools/call': {
      const args = message.params?.arguments ?? {};
      switch (message.params?.name) {
        case 'echo': return reply(text(args.text ?? ''));
        case 'add': return reply(text(Number(args.a) + Number(args.b)));
        case 'argv': return reply(text(JSON.stringify(process.argv.slice(2))));
        case 'env': return reply(text(JSON.stringify(Object.keys(process.env).sort())));
        case 'sleep': await new Promise((resolve) => setTimeout(resolve, Number(args.ms) || 1000)); return reply(text('awake'));
        case 'big': return reply(text('x'.repeat(Number(args.size) || 50000)));
        case 'crash': onCrash(); return undefined;
        default: return reply({ content: [{ type: 'text', text: 'Unknown tool' }], isError: true });
      }
    }
    default: return fail(-32601, 'Method not found');
  }
}

// node --test also finds this file under test/ and runs it (with NODE_TEST_CONTEXT set): then it serves nothing
// and ends at once. Started as a plugin, it gets TwinStudio's minimal environment, which never has that variable.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && !process.env.NODE_TEST_CONTEXT) {
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!line) continue;
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      void answer(message).then((result) => { if (result) process.stdout.write(JSON.stringify(result) + '\n'); });
    }
  });
  // A log line on stdout that is not JSON: the client must pass it over.
  process.stdout.write('standin-mcp ready\n');
  process.stdin.on('end', () => process.exit(0));
}
