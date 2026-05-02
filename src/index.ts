#!/usr/bin/env node
// ggpt — fast terminal LLM with file + pipe input.
// Defaults: https://api.g0i.ai/v1, model claude-haiku-4-5, key from $OPENAI_API_KEY or ~/.config/ggpt/config.json

import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import OpenAI from 'openai';

const VERSION = '0.1.0';

const CONFIG_DIR = join(homedir(), '.config', 'ggpt');
const CONFIG_PATH = join(CONFIG_DIR, 'config.json');

type Config = {
  base_url: string;
  api_key: string;
  default_model: string;
};

const DEFAULT_CONFIG: Config = {
  base_url: 'https://api.g0i.ai/v1',
  api_key: '',
  default_model: 'claude-haiku-4-5',
};

function loadConfig(): Config {
  if (!existsSync(CONFIG_PATH)) {
    return { ...DEFAULT_CONFIG };
  }
  try {
    const raw = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
    return { ...DEFAULT_CONFIG, ...raw };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function saveConfig(cfg: Config) {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
  writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
}

const HELP = `ggpt v${VERSION} — fast terminal LLM

USAGE
  ggpt "your prompt"                              # one-shot question
  ggpt -m gpt-5.5 "your prompt"                   # pick a model
  ggpt -f main.py "review this code"              # attach a file
  ggpt -f a.py -f b.py "compare these"            # multiple files
  cat log.txt | ggpt "summarize errors"           # stdin pipe
  echo "hi" | ggpt                                # pipe-only (no prompt arg)

CONFIG
  ggpt --config                                   # show config path + values
  ggpt --set-key sk-...                           # save API key
  ggpt --set-model claude-opus-4-7                # save default model
  ggpt --set-base https://api.g0i.ai/v1           # save base URL

  Env vars override config:
    OPENAI_API_KEY    - API key
    OPENAI_BASE_URL   - base URL (default https://api.g0i.ai/v1)
    GGPT_MODEL        - default model

OPTIONS
  -m, --model <id>    model ID (e.g. claude-opus-4-7, gpt-5.5, qwen3.6:35b)
  -f, --file <path>   attach a file (repeatable)
  -s, --system <txt>  system prompt
  -t, --temperature   0.0 - 2.0 (default 0.7)
      --max-tokens N  output cap (default unlimited)
      --no-stream     wait for full response, then print
      --raw           print response without trailing newline
  -h, --help          this help
  -v, --version       version

DEFAULTS
  base_url:   https://api.g0i.ai/v1   (g0i — 470+ models, free trial at g0i.ai)
  model:      claude-haiku-4-5
  stream:     true

EXAMPLES
  ggpt "explain quicksort in 3 lines"
  ggpt -m claude-opus-4-7 -f auth.py "find security issues"
  git diff | ggpt "write a commit message"
  ggpt -s "you are a brutal code reviewer" -f main.py
`;

function parseArgs(argv: string[]) {
  const out = {
    model: '' as string,
    files: [] as string[],
    system: '' as string,
    temperature: 0.7,
    max_tokens: 0,
    stream: true,
    raw: false,
    prompt: [] as string[],
    help: false,
    version: false,
    config: false,
    set_key: '' as string,
    set_model: '' as string,
    set_base: '' as string,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    switch (a) {
      case '-h': case '--help': out.help = true; break;
      case '-v': case '--version': out.version = true; break;
      case '--config': out.config = true; break;
      case '--set-key': out.set_key = next(); break;
      case '--set-model': out.set_model = next(); break;
      case '--set-base': out.set_base = next(); break;
      case '-m': case '--model': out.model = next(); break;
      case '-f': case '--file': out.files.push(next()); break;
      case '-s': case '--system': out.system = next(); break;
      case '-t': case '--temperature': out.temperature = parseFloat(next()); break;
      case '--max-tokens': out.max_tokens = parseInt(next(), 10); break;
      case '--no-stream': out.stream = false; break;
      case '--raw': out.raw = true; break;
      default:
        out.prompt.push(a);
    }
  }
  return out;
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf-8');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) { console.log(HELP); return; }
  if (args.version) { console.log(`ggpt v${VERSION}`); return; }

  const cfg = loadConfig();

  // Config commands
  if (args.config) {
    console.log(`config path: ${CONFIG_PATH}`);
    console.log(`base_url:    ${cfg.base_url}`);
    console.log(`default_model: ${cfg.default_model}`);
    console.log(`api_key:     ${cfg.api_key ? cfg.api_key.slice(0, 8) + '...' : '(not set)'}`);
    return;
  }
  if (args.set_key || args.set_model || args.set_base) {
    if (args.set_key) cfg.api_key = args.set_key;
    if (args.set_model) cfg.default_model = args.set_model;
    if (args.set_base) cfg.base_url = args.set_base;
    saveConfig(cfg);
    console.log(`saved to ${CONFIG_PATH}`);
    return;
  }

  // Build prompt content
  const promptText = args.prompt.join(' ').trim();
  const stdin = await readStdin();
  const fileBlocks: string[] = [];
  for (const fpath of args.files) {
    if (!existsSync(fpath)) {
      console.error(`ggpt: file not found: ${fpath}`);
      process.exit(2);
    }
    const content = readFileSync(fpath, 'utf-8');
    fileBlocks.push(`--- ${fpath} ---\n${content}`);
  }

  if (!promptText && !stdin && fileBlocks.length === 0) {
    console.error(HELP);
    process.exit(2);
  }

  // Compose user message
  let userContent = '';
  if (fileBlocks.length) userContent += fileBlocks.join('\n\n') + '\n\n';
  if (stdin.trim()) userContent += stdin.trim() + '\n\n';
  if (promptText) userContent += promptText;
  if (!userContent.trim()) userContent = stdin || promptText;

  const messages: any[] = [];
  if (args.system) messages.push({ role: 'system', content: args.system });
  messages.push({ role: 'user', content: userContent });

  // Resolve config
  const apiKey = process.env.OPENAI_API_KEY || cfg.api_key;
  const baseURL = process.env.OPENAI_BASE_URL || cfg.base_url;
  const model = args.model || process.env.GGPT_MODEL || cfg.default_model;

  if (!apiKey) {
    console.error('ggpt: no API key. Set one with:  ggpt --set-key sk-...');
    console.error('  Get a free key at https://g0i.ai/api-keys (or use any OpenAI-compatible key).');
    process.exit(2);
  }

  const client = new OpenAI({ apiKey, baseURL });

  const params: any = {
    model,
    messages,
    temperature: args.temperature,
    stream: args.stream,
  };
  if (args.max_tokens > 0) params.max_tokens = args.max_tokens;

  try {
    if (args.stream) {
      const stream = await client.chat.completions.create(params);
      // @ts-ignore — stream:true returns AsyncIterable in v4
      for await (const chunk of stream) {
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta) process.stdout.write(delta);
      }
      if (!args.raw) process.stdout.write('\n');
    } else {
      const response: any = await client.chat.completions.create(params);
      const content = response.choices?.[0]?.message?.content || '';
      process.stdout.write(content);
      if (!args.raw) process.stdout.write('\n');
    }
  } catch (e: any) {
    const msg = e?.error?.message || e?.message || String(e);
    const status = e?.status || e?.statusCode || '';
    console.error(`ggpt: ${status ? `[${status}] ` : ''}${msg}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error('ggpt: unexpected error:', e?.message || e);
  process.exit(1);
});
