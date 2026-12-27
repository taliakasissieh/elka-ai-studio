#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
test "$(stat -c %s Qwen3-4B-Q4_K_M.gguf)" = '2497280256'
echo '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5  Qwen3-4B-Q4_K_M.gguf' | sha256sum -c
export LD_LIBRARY_PATH="$PWD/runtime/llama-b13733"
runtime/llama-b13733/llama-server -m Qwen3-4B-Q4_K_M.gguf --host 127.0.0.1 --port 8765 --no-webui --no-webui-mcp-proxy -ngl 0 -t 8 -tb 8 -c 8192 -np 1 --reasoning-budget 0 > local-runtime.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for x in $(seq 1 90); do
 if curl -fsS --max-time 1 http://127.0.0.1:8765/health >/dev/null; then break; fi
 kill -0 "$pid"; sleep 1
done
curl -fsS http://127.0.0.1:8765/health
node local-ai-evidence.mjs
