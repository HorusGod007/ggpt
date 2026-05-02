# ggpt

Fast terminal LLM with file + pipe input. Defaults to [g0i](https://g0i.ai) — OpenAI/Anthropic-compatible gateway with **470+ models** including Claude Opus 4.7, GPT-5.x, Gemini 3 Pro, Qwen3, Kimi K2, DeepSeek. Works with **any** OpenAI-compatible endpoint.

```bash
$ ggpt "explain quicksort in 3 lines"
Quicksort partitions an array around a pivot, recursively sorting smaller and larger halves. Average O(n log n), worst O(n²) on already-sorted input. The lomuto and hoare partition schemes are the two common ways to choose a pivot.

$ git diff | ggpt "write a commit message"
fix(auth): handle expired refresh tokens with automatic retry

$ ggpt -m claude-opus-4-7 -f auth.py "find security issues"
1. Line 23: hardcoded JWT secret — should be in env vars
2. Line 47: SQL injection risk on user_id parameter
...
```

## Install

```bash
npm install -g g0i-cli
```

Or use npx without installing:

```bash
npx g0i-cli "your prompt"
```

## Setup

Get a free API key at [g0i.ai/api-keys](https://g0i.ai/api-keys) (free trial credits, no card needed). Then:

```bash
ggpt --set-key sk-...
```

That's it. ggpt now uses g0i by default with 470+ models available.

To use a different OpenAI-compatible endpoint:

```bash
ggpt --set-base https://your-endpoint.com/v1
ggpt --set-key your-key
```

Or use environment variables (override config):

```bash
export OPENAI_API_KEY=sk-...
export OPENAI_BASE_URL=https://api.g0i.ai/v1
```

## Usage

```bash
# One-shot question
ggpt "what's the capital of France?"

# Pick a model (any model from your endpoint)
ggpt -m claude-opus-4-7 "write a python decorator for caching"
ggpt -m gpt-5.5 "..."
ggpt -m kimi-k2.6 "..."

# Attach a file (repeatable)
ggpt -f main.py "review this code for bugs"
ggpt -f a.py -f b.py "compare these implementations"

# Pipe stdin
cat error.log | ggpt "what errors are recurring here?"
git diff | ggpt "write a commit message"
ls -la | ggpt "what's the largest file?"

# System prompt
ggpt -s "you are a brutal code reviewer" -f code.py

# No streaming (wait for full response)
ggpt --no-stream "..."

# Cap output tokens
ggpt --max-tokens 200 "..."
```

## Model picker

Any model your endpoint serves works. With g0i:

| Model ID | Use case |
|---|---|
| `claude-opus-4-7` | Best for complex reasoning, large refactors |
| `claude-sonnet-4-6` | Daily-driver — fast, capable |
| `claude-haiku-4-5` | Quick edits, cheap, instant (the default) |
| `gpt-5.5` | OpenAI flagship, full Responses API |
| `gpt-5.4` | Cheaper GPT-5 family |
| `gpt-5-codex` | Code-specialized |
| `gemini-3.1-pro-preview` | Long context, vision |
| `qwen3.6:35b` | Strong open-source coding model |
| `kimi-k2.6` | Best for long-context Asian content |
| `deepseek-v3.1:671b-cloud` | Massive reasoning model |

Browse the full live catalog at [g0i.ai/models](https://g0i.ai/models).

## Config

```bash
ggpt --config              # show current config
ggpt --set-key sk-...      # save API key
ggpt --set-model gpt-5.5   # save default model
ggpt --set-base https://...# save base URL
```

Config lives at `~/.config/ggpt/config.json`.

Env vars override config:
- `OPENAI_API_KEY` — API key
- `OPENAI_BASE_URL` — base URL (default `https://api.g0i.ai/v1`)
- `GGPT_MODEL` — default model

## Why ggpt over alternatives?

- **Defaults that just work** — pre-configured for [g0i](https://g0i.ai), the unified gateway with the cheapest Claude Opus access available
- **No subscription** — pay-as-you-go from $40/mo, free trial credits
- **One key, every model** — switch between Claude, GPT, Gemini, Qwen mid-session without buying multiple subscriptions
- **Pipe + file native** — most CLI LLMs treat stdin/files as afterthoughts; ggpt makes them first-class
- **No tracking, no analytics** — pure CLI, all calls go directly to your endpoint
- **Tiny** — single TypeScript file, only depends on `openai` SDK

## Use with other endpoints

ggpt works with any OpenAI-compatible API:

```bash
# OpenAI directly
ggpt --set-base https://api.openai.com/v1
ggpt --set-key sk-... # your OpenAI key
ggpt -m gpt-5.5 "..."

# Local Ollama
ggpt --set-base http://localhost:11434/v1
ggpt --set-key ollama
ggpt -m llama3.2 "..."

# OpenRouter
ggpt --set-base https://openrouter.ai/api/v1
ggpt --set-key sk-or-...
ggpt -m anthropic/claude-3.5-sonnet "..."
```

## License

MIT
