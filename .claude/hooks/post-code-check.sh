#!/bin/bash
# post-code-check.sh | PostToolUse hook | Claude Code
# Auto-detecta linguagem, runtime e ferramentas instaladas.
# Verifica: Lint · Code Smell · Segurança · Cobertura (≥80%)
# Exit 0 → OK/avisos | Exit 2 → crítico

set -euo pipefail

INPUT=$(cat)
_json() { printf '%s' "$INPUT" | python3 -c "$1" 2>/dev/null || echo ""; }

TOOL_NAME=$(_json "import sys,json; print(json.load(sys.stdin).get('tool_name',''))")
FILE_PATH=$(_json "import sys,json; data=json.load(sys.stdin).get('tool_input',{}); print(data.get('file_path') or data.get('path') or '')")

case "$TOOL_NAME" in
  Write|Edit|MultiEdit|str_replace_based_edit_tool) ;;
  *) exit 0 ;;
esac

[[ -z "$FILE_PATH" || ! -f "$FILE_PATH" ]] && exit 0

FILE_ABS=$(realpath "$FILE_PATH")
FILENAME=$(basename "$FILE_PATH")
FILEDIR=$(dirname "$FILE_ABS")
PROJECT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
EXT=$(echo "${FILE_PATH##*.}" | tr '[:upper:]' '[:lower:]')

ISSUES=()
WARNINGS=()
PASS=()
COV_MSG=""

safe_run() { "$@" 2>&1 || true; }

record() {
  local label="$1" output="$2" level="$3"
  if   [[ -z "$output" ]];       then PASS+=("✅ $label")
  elif [[ "$level" == "warn" ]]; then WARNINGS+=("🟡 $label:\n$output")
  else                                ISSUES+=("🔴 $label:\n$output")
  fi
}

find_bin() {
  local name="$1" dir="$FILEDIR"
  while [[ "$dir" != "/" ]]; do
    [[ -x "$dir/node_modules/.bin/$name" ]] && { echo "$dir/node_modules/.bin/$name"; return; }
    dir=$(dirname "$dir")
  done
  [[ -x "$PROJECT_ROOT/node_modules/.bin/$name" ]] && { echo "$PROJECT_ROOT/node_modules/.bin/$name"; return; }
  command -v "$name" 2>/dev/null || echo ""
}

eslint_fmt() {
  local ver; ver=$("$1" --version 2>/dev/null | grep -oE '[0-9]+' | head -1)
  [[ "${ver:-0}" -ge 9 ]] && echo "stylish" || echo "compact"
}

find_python() {
  local sub; sub=$(find "$PROJECT_ROOT" -maxdepth 4 -name python3 -path "*/bin/python3" 2>/dev/null | head -1)
  for c in \
    "$PROJECT_ROOT/.venv/bin/python3" \
    "$PROJECT_ROOT/venv/bin/python3" \
    "${sub:-}" \
    "$(command -v python3 2>/dev/null || true)"
  do [[ -x "$c" ]] && { echo "$c"; return; }; done
  echo "python3"
}

py_has() { "$1" -m "$2" --version &>/dev/null 2>&1; }

# ── Universais ────────────────────────────────────────────────────────────────
check_secrets() {
  local tokens
  tokens=$(grep -nEo \
    "(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|sk-[A-Za-z0-9]{32,}|xox[baprs]-[0-9A-Za-z\-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY)" \
    "$FILE_PATH" 2>/dev/null | head -5 || true)
  [[ -n "$tokens" ]] && ISSUES+=("🔴 SEGURANÇA — Token/chave detectada:\n$tokens")

  local creds
  creds=$(grep -niE \
    '(password|passwd|secret|api_key|apikey|auth_token)\s*[:=]\s*["'"'"'][^"'"'"'\$\{]{4,}["'"'"']' \
    "$FILE_PATH" 2>/dev/null \
    | grep -viE '(example|sample|placeholder|your_|<[a-z]|os\.|env\.|config\.|getenv|environ)' \
    | head -5 || true)
  [[ -n "$creds" ]] && ISSUES+=("🔴 SEGURANÇA — Credencial hardcoded:\n$creds")
}

check_debug() {
  local pattern
  case "$EXT" in
    py)            pattern='print\s*\(|breakpoint\(\)|pdb\.' ;;
    ts|tsx|js|jsx) pattern='console\.(log|warn|error|debug|info)\s*\(|debugger' ;;
    rb)            pattern='binding\.pry|byebug' ;;
    go)            pattern='fmt\.Print' ;;
    *)             return ;;
  esac
  local out; out=$(grep -nE "$pattern" "$FILE_PATH" 2>/dev/null | head -5 || true)
  [[ -n "$out" ]] && WARNINGS+=("🟡 DEBUG esquecido:\n$out")
}

check_debt() {
  local out; out=$(grep -nE "\b(TODO|FIXME|HACK|XXX)\b" "$FILE_PATH" 2>/dev/null | head -8 || true)
  [[ -n "$out" ]] && WARNINGS+=("🟡 DÍVIDA TÉCNICA:\n$out")
}

# ── Cobertura Python ──────────────────────────────────────────────────────────
check_coverage_python() {
  local PY="$1"
  py_has "$PY" pytest || { COV_MSG="⚠️  pytest não instalado"; return; }

  local module; module=$(basename "$FILE_PATH" .py)
  local test_file
  test_file=$(find "$PROJECT_ROOT" \
    \( -name "test_${module}.py" -o -name "${module}_test.py" \) \
    -not -path '*/node_modules/*' 2>/dev/null | head -1)

  if [[ -z "$test_file" ]]; then
    COV_MSG="⚠️  sem teste — crie: tests/test_${module}.py"
    WARNINGS+=("🟡 COBERTURA — teste ausente para ${FILENAME}")
    return
  fi

  local cov_out
  cov_out=$(safe_run "$PY" -m pytest "$test_file" \
    --cov="$FILEDIR" --cov-report=term-missing --cov-fail-under=80 -q --tb=no)

  local pct; pct=$(echo "$cov_out" | grep -oE '[0-9]+%' | tail -1 | tr -d '%')
  if [[ -n "$pct" ]]; then
    if (( pct >= 80 )); then
      PASS+=("✅ Cobertura: ${pct}% (≥80%)")
      COV_MSG="✅ ${pct}%"
    else
      ISSUES+=("🔴 COBERTURA — ${pct}% < 80%:\n$(echo "$cov_out" | grep -E "TOTAL|Missing" | head -5)")
      COV_MSG="🔴 ${pct}%"
    fi
  fi
}

# ── Cobertura Jest ────────────────────────────────────────────────────────────
check_coverage_jest() {
  local jest="$1"
  [[ -z "$jest" ]] && { COV_MSG="⚠️  jest não encontrado"; return; }

  local module; module=$(basename "$FILE_PATH" | sed 's/\.[^.]*$//')
  local test_file
  test_file=$(find "$PROJECT_ROOT" \
    \( -name "${module}.test.*" -o -name "${module}.spec.*" \) \
    -not -path '*/node_modules/*' 2>/dev/null | head -1)

  if [[ -z "$test_file" ]]; then
    COV_MSG="⚠️  sem teste — crie: __tests__/${module}.test.${EXT}"
    WARNINGS+=("🟡 COBERTURA — teste ausente para ${FILENAME}")
    return
  fi

  local cov_out
  cov_out=$(safe_run "$jest" "$test_file" \
    --coverage \
    --coverageThreshold='{"global":{"lines":80}}' \
    --passWithNoTests 2>&1)

  local pct; pct=$(echo "$cov_out" | grep -i "Lines\|All files" | grep -oE '[0-9]+\.[0-9]+' | head -1)
  local pct_int; pct_int=$(echo "${pct:-0}" | cut -d. -f1)

  if [[ -n "$pct" ]]; then
    if (( pct_int >= 80 )); then
      PASS+=("✅ Cobertura: ${pct}% (≥80%)")
      COV_MSG="✅ ${pct}%"
    else
      ISSUES+=("🔴 COBERTURA — ${pct}% < 80%")
      COV_MSG="🔴 ${pct}%"
    fi
  fi
}

# ── Python ────────────────────────────────────────────────────────────────────
check_python() {
  local PY; PY=$(find_python)

  if py_has "$PY" ruff; then
    record "Lint (ruff)" "$(safe_run "$PY" -m ruff check "$FILE_PATH" --output-format=concise)" "error"
  elif py_has "$PY" flake8; then
    record "Lint (flake8)" "$(safe_run "$PY" -m flake8 "$FILE_PATH" --max-line-length=120)" "error"
  fi

  if py_has "$PY" mypy; then
    local out; out=$(safe_run "$PY" -m mypy "$FILE_PATH" --ignore-missing-imports --no-error-summary \
      | grep -vE "^(Found|Success)" | head -15)
    record "Types (mypy)" "$out" "error"
  fi

  if py_has "$PY" radon; then
    local cc; cc=$(safe_run "$PY" -m radon cc "$FILE_PATH" -s -n C | head -10)
    [[ -n "$cc" ]] && WARNINGS+=("🟡 CODE SMELL — Complexidade alta (≥C):\n$cc")
    local mi; mi=$(safe_run "$PY" -m radon mi "$FILE_PATH" -s | grep -E '\s[BC]$' | head -5)
    [[ -n "$mi" ]] && WARNINGS+=("🟡 CODE SMELL — Manutenibilidade baixa:\n$mi")
  fi

  local long_fn
  long_fn=$(awk '
    /^(async )?def |^    (async )?def / { fn=$0; ln=NR; c=0 }
    fn { c++ }
    c > 50 { printf "  linha %d: %s (~%d linhas)\n", ln, fn, c; fn=""; c=0 }
  ' "$FILE_PATH" | head -5)
  [[ -n "$long_fn" ]] && WARNINGS+=("🟡 CODE SMELL — Funções longas (>50l):\n$long_fn")

  if py_has "$PY" bandit; then
    local out; out=$(safe_run "$PY" -m bandit -q -ll "$FILE_PATH" | grep -E "Issue|Severity" | head -15)
    record "Segurança (bandit)" "$out" "error"
  fi

  check_coverage_python "$PY"
}

# ── TS/JS ─────────────────────────────────────────────────────────────────────
check_ts_js() {
  local eslint; eslint=$(find_bin eslint)
  if [[ -n "$eslint" ]]; then
    local fmt; fmt=$(eslint_fmt "$eslint")
    local raw; raw=$(safe_run "$eslint" "$FILE_PATH" --format="$fmt" --no-warn-ignored 2>/dev/null \
                  || safe_run "$eslint" "$FILE_PATH" --format="$fmt")
    local errors; errors=$(echo "$raw" | grep -iE "^\s*[0-9]+:[0-9]+\s+error" | grep -v "problem" | head -10)
    local warns;  warns=$(echo  "$raw" | grep -iE "^\s*[0-9]+:[0-9]+\s+warning" | grep -v "problem" | head -5)
    [[ -n "$errors" ]] && ISSUES+=("🔴 Lint (eslint):\n$errors") || PASS+=("✅ Lint (eslint)")
    [[ -n "$warns"  ]] && WARNINGS+=("🟡 Lint warnings:\n$warns")
  fi

  case "$EXT" in ts|tsx)
    local tsc; tsc=$(find_bin tsc)
    if [[ -n "$tsc" ]]; then
      local out; out=$(safe_run "$tsc" --noEmit --skipLibCheck 2>&1 | grep -F "$FILENAME" | head -10)
      record "Types (tsc)" "$out" "error"
    fi
  ;; esac

  local any_count; any_count=$(grep -c ": any" "$FILE_PATH" 2>/dev/null || echo 0)
  (( any_count > 3 )) && WARNINGS+=("🟡 CODE SMELL — 'any' excessivo (${any_count}×)")

  local long_fn
  long_fn=$(awk '/function |\) \{|=> \{/{fn=NR} fn&&NR-fn>60{print "linha "fn" (~"NR-fn"l)";fn=0}' \
    "$FILE_PATH" | head -3)
  [[ -n "$long_fn" ]] && WARNINGS+=("🟡 CODE SMELL — Funções longas (>60l):\n$long_fn")

  local dangerous
  dangerous=$(grep -nE "eval\s*\(|\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\(" \
    "$FILE_PATH" 2>/dev/null | head -5 || true)
  [[ -n "$dangerous" ]] && ISSUES+=("🔴 SEGURANÇA — eval/innerHTML:\n$dangerous")

  local jest; jest=$(find_bin jest)
  check_coverage_jest "$jest"
}

# ── Go / Ruby / PHP / Shell ───────────────────────────────────────────────────
check_go() {
  command -v go &>/dev/null && record "Lint (go vet)" "$(safe_run go vet "$FILE_PATH" | head -15)" "error"
}

check_ruby() {
  command -v rubocop &>/dev/null || return
  local out; out=$(safe_run rubocop "$FILE_PATH" --format=clang | grep -E "[CWEF]:" | head -15)
  local errors; errors=$(echo "$out" | grep -E "[EF]:" | head -10)
  [[ -n "$errors" ]] && ISSUES+=("🔴 Lint (rubocop):\n$errors") || PASS+=("✅ Lint (rubocop)")
}

check_shell() {
  command -v shellcheck &>/dev/null || return
  local out; out=$(safe_run shellcheck -f gcc "$FILE_PATH" | head -15)
  local errors; errors=$(echo "$out" | grep " error:" | head -10)
  local warns;  warns=$(echo  "$out" | grep " warning:" | head -5)
  [[ -n "$errors" ]] && ISSUES+=("🔴 Lint (shellcheck):\n$errors") || PASS+=("✅ Lint (shellcheck)")
  [[ -n "$warns"  ]] && WARNINGS+=("🟡 Style (shellcheck):\n$warns")
}

# ── Dispatch ──────────────────────────────────────────────────────────────────
case "$EXT" in
  py)            check_python ;;
  ts|tsx|js|jsx) check_ts_js  ;;
  go)            check_go     ;;
  rb)            check_ruby   ;;
  sh|bash|zsh)   check_shell  ;;
esac

check_secrets
check_debug
check_debt

# ── Output ────────────────────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🔍 Code Check  →  $FILENAME"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
for p in "${PASS[@]}";     do echo -e "$p";   done
for w in "${WARNINGS[@]}"; do echo -e "\n$w"; done
for i in "${ISSUES[@]}";   do echo -e "\n$i"; done
[[ -n "${COV_MSG:-}" ]] && echo -e "\n  Cobertura: $COV_MSG"

if (( ${#ISSUES[@]} > 0 )); then
  echo ""
  echo "⚠️  Corrija os itens 🔴 antes de continuar."
  exit 2
fi

(( ${#PASS[@]} == 0 && ${#WARNINGS[@]} == 0 )) && \
  echo "  (nenhuma ferramenta encontrada para .$EXT)"
echo ""
exit 0
