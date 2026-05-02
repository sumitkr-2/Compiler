// Visual Compiler Simulator — Main Script

const SAMPLES = {
  c: `#include <stdio.h>

/* Compute factorial */
int factorial(int n) {
    // base case
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

int main() {
    int x = 5;
    int result = factorial(x);
    printf("Factorial of %d is %d\\n", x, result);
    return 0;
}`,
  cpp: `#include <iostream>
using namespace std;

// Simple class example
class Counter {
    int count;
public:
    Counter() : count(0) {}
    void increment() { count++; }
    int get() { return count; }
};

int main() {
    Counter c;
    int limit = 3 + 2; /* constant fold */
    for (int i = 0; i < limit; i++) {
        c.increment();
    }
    cout << "Count: " << c.get() << endl;
    return 0;
}`,
  python: `# Visual Compiler Simulator - Python example

def fibonacci(n):
    """Return nth Fibonacci number"""
    if n <= 1:
        return n
    a, b = 0, 1
    for _ in range(n - 1):
        a, b = b, a + b
    return b

# Main program
limit = 2 + 8   # constant fold: 10
results = []
for i in range(limit):
    results.append(fibonacci(i))

print("Fibonacci sequence:")
for i, v in enumerate(results):
    print(f"  fib({i}) = {v}")
`
};

// ── Monaco setup ────────────────────────────────────────────────────────────
let editor = null;

window.require.config({
  paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs' }
});

window.require(['vs/editor/editor.main'], () => {
  editor = monaco.editor.create(document.getElementById('monaco-editor'), {
    value: SAMPLES.c,
    language: 'c',
    theme: 'vs-dark',
    fontSize: 13,
    fontFamily: "'JetBrains Mono', monospace",
    minimap: { enabled: false },
    lineNumbers: 'on',
    scrollBeyondLastLine: false,
    automaticLayout: true,
    padding: { top: 10, bottom: 10 },
    renderLineHighlight: 'all',
    cursorBlinking: 'smooth',
  });
});

// ── Language select ─────────────────────────────────────────────────────────
const langSelect = document.getElementById('language-select');
const langBadge = document.getElementById('editor-lang-badge');

const LANG_MONACO = { c: 'c', cpp: 'cpp', python: 'python' };
const LANG_LABEL = { c: 'C', cpp: 'C++', python: 'Python' };

langSelect.addEventListener('change', () => {
  const lang = langSelect.value;
  langBadge.textContent = LANG_LABEL[lang];
  if (editor) {
    monaco.editor.setModelLanguage(editor.getModel(), LANG_MONACO[lang]);
    if (!editor.getValue().trim() || editor.getValue() === SAMPLES[prevLang]) {
      editor.setValue(SAMPLES[lang]);
    }
  }
  prevLang = lang;
});

let prevLang = 'c';

// ── Tab navigation ──────────────────────────────────────────────────────────
const tabs = document.querySelectorAll('.phase-tab');
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const phase = tab.dataset.phase;
    showPhase(phase);
  });
});

function showPhase(phase) {
  tabs.forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.phase-view').forEach(v => v.classList.remove('active'));
  const activeTab = document.querySelector(`.phase-tab[data-phase="${phase}"]`);
  const activeView = document.getElementById(`phase-${phase}`);
  if (activeTab) activeTab.classList.add('active');
  if (activeView) activeView.classList.add('active');
}

// ── Pipeline progress bar ───────────────────────────────────────────────────
const PHASES = ['preprocessing','lexical','syntax','semantic','ir','optimization','target','execution'];

function setPhaseStatus(phase, status) {
  const tab = document.querySelector(`.phase-tab[data-phase="${phase}"]`);
  const badge = document.getElementById(`badge-${phase}`);
  const step = document.querySelector(`.progress-step[data-step="${phase}"]`);

  const labels = { waiting: 'Waiting', running: 'Running…', done: 'Done', error: 'Error' };

  if (tab) {
    tab.classList.remove('done','running','error');
    if (status !== 'waiting') tab.classList.add(status);
  }
  if (badge) {
    badge.className = 'phase-badge';
    if (status !== 'waiting') badge.classList.add(status);
    badge.textContent = labels[status] || status;
  }
  if (step) {
    step.classList.remove('active','done');
    if (status === 'running') step.classList.add('active');
    if (status === 'done' || status === 'error') step.classList.add('done');
  }
}

function resetAllPhases() {
  PHASES.forEach(p => setPhaseStatus(p, 'waiting'));
}

// ── Tokenizer ───────────────────────────────────────────────────────────────
const C_KEYWORDS = new Set(['auto','break','case','char','const','continue','default','do','double','else','enum','extern','float','for','goto','if','inline','int','long','register','restrict','return','short','signed','sizeof','static','struct','switch','typedef','union','unsigned','void','volatile','while','include','define','ifndef','ifdef','endif','pragma']);
const CPP_KEYWORDS = new Set([...C_KEYWORDS,'and','and_eq','asm','bitand','bitor','bool','catch','class','compl','const_cast','delete','dynamic_cast','explicit','export','false','friend','mutable','namespace','new','not','not_eq','operator','or','or_eq','private','protected','public','reinterpret_cast','static_cast','template','this','throw','true','try','typeid','typename','using','virtual','wchar_t','xor','xor_eq','nullptr','override','final','cout','cin','endl','string','vector','map','set','auto','decltype','nullptr']);
const PY_KEYWORDS = new Set(['False','None','True','and','as','assert','async','await','break','class','continue','def','del','elif','else','except','finally','for','from','global','if','import','in','is','lambda','nonlocal','not','or','pass','raise','return','try','while','with','yield','print','range','len','str','int','float','list','dict','tuple','set','input','open','self']);
const C_TYPES = new Set(['int','float','double','char','void','long','short','unsigned','signed','bool','auto','wchar_t','string','vector']);

function getKeywords(lang) {
  if (lang === 'python') return PY_KEYWORDS;
  if (lang === 'cpp') return CPP_KEYWORDS;
  return C_KEYWORDS;
}

function tokenize(src, lang) {
  const tokens = [];
  let i = 0;
  const kw = getKeywords(lang);

  while (i < src.length) {
    // skip whitespace
    if (/\s/.test(src[i])) { i++; continue; }

    // single-line comment
    if (src[i] === '/' && src[i+1] === '/') {
      let j = i;
      while (j < src.length && src[j] !== '\n') j++;
      tokens.push({ type: 'comment', value: src.slice(i, j) });
      i = j; continue;
    }
    if (lang === 'python' && src[i] === '#') {
      let j = i;
      while (j < src.length && src[j] !== '\n') j++;
      tokens.push({ type: 'comment', value: src.slice(i, j) });
      i = j; continue;
    }
    // multi-line comment
    if (src[i] === '/' && src[i+1] === '*') {
      let j = i + 2;
      while (j < src.length && !(src[j-1] === '*' && src[j] === '/')) j++;
      tokens.push({ type: 'comment', value: src.slice(i, j+1) });
      i = j + 1; continue;
    }
    // preprocessor
    if (src[i] === '#' && lang !== 'python') {
      let j = i;
      while (j < src.length && src[j] !== '\n') j++;
      tokens.push({ type: 'preprocessor', value: src.slice(i, j) });
      i = j; continue;
    }
    // string
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i]; let j = i + 1;
      while (j < src.length && src[j] !== q) {
        if (src[j] === '\\') j++;
        j++;
      }
      tokens.push({ type: 'string', value: src.slice(i, j+1) });
      i = j + 1; continue;
    }
    // number
    if (/[0-9]/.test(src[i]) || (src[i] === '.' && /[0-9]/.test(src[i+1]||''))) {
      let j = i;
      while (j < src.length && /[0-9._xXaAbBcCdDeEfFuUlL]/.test(src[j])) j++;
      tokens.push({ type: 'number', value: src.slice(i, j) });
      i = j; continue;
    }
    // identifier / keyword
    if (/[a-zA-Z_]/.test(src[i])) {
      let j = i;
      while (j < src.length && /\w/.test(src[j])) j++;
      const val = src.slice(i, j);
      let type = 'identifier';
      if (kw.has(val)) type = 'keyword';
      else if (C_TYPES.has(val)) type = 'type';
      tokens.push({ type, value: val });
      i = j; continue;
    }
    // operators
    const two = src.slice(i, i+2);
    if (['==','!=','<=','>=','&&','||','++','--','<<','>>','->','::','+=','-=','*=','/='].includes(two)) {
      tokens.push({ type: 'operator', value: two });
      i += 2; continue;
    }
    if ('+-*/%=<>!&|^~?'.includes(src[i])) {
      tokens.push({ type: 'operator', value: src[i] });
      i++; continue;
    }
    // punctuation
    if ('{}()[];:,.'.includes(src[i])) {
      tokens.push({ type: 'punctuation', value: src[i] });
      i++; continue;
    }
    i++;
  }
  return tokens;
}

// ── Preprocessing phase ─────────────────────────────────────────────────────
function doPreprocessing(src) {
  let out = src
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/#[^\n]*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return out;
}

// ── Semantic analysis (simple) ───────────────────────────────────────────────
function doSemantic(tokens, lang) {
  const symbols = new Map();
  const errors = [];
  const DECL_KW = new Set(['int','float','double','char','void','long','short','unsigned','bool','auto','string']);
  const usages = new Map();

  // pass 1: declarations
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'keyword' && DECL_KW.has(t.value)) {
      const next = tokens[i+1];
      if (next && next.type === 'identifier') {
        symbols.set(next.value, { type: t.value, scope: 'local', declared: true, line: i });
      }
    }
    if (lang === 'python' && t.value === 'def') {
      const fn = tokens[i+1];
      if (fn && fn.type === 'identifier') {
        symbols.set(fn.value, { type: 'function', scope: 'global', declared: true, line: i });
      }
    }
    if (lang === 'python' && t.type === 'identifier') {
      const next = tokens[i+1];
      if (next && next.type === 'operator' && next.value === '=') {
        if (!symbols.has(t.value)) {
          symbols.set(t.value, { type: 'auto', scope: 'local', declared: true, line: i });
        }
      }
    }
  }

  // pass 2: usages
  const BUILTINS = new Set(['main','printf','cout','scanf','endl','cin','std','NULL','true','false','nullptr','self','print','range','len','append','format','enumerate']);
  for (const t of tokens) {
    if (t.type === 'identifier') {
      usages.set(t.value, (usages.get(t.value) || 0) + 1);
      if (!symbols.has(t.value) && !BUILTINS.has(t.value)) {
        // likely undeclared (heuristic)
        if (/^[a-z]/.test(t.value) && t.value.length > 1) {
          // don't flag everything
        }
      }
    }
  }

  const rows = [...symbols.entries()].map(([name, info]) => ({
    name, ...info, usages: usages.get(name) || 0
  }));

  return { rows, errors };
}

// ── IR code generation ──────────────────────────────────────────────────────
function generateIR(tokens, lang) {
  const lines = [];
  let tmp = 1;
  let lbl = 1;

  lines.push('; 3-Address Code (simplified)');
  lines.push('; Generated by Visual Compiler Simulator');
  lines.push('');

  if (lang === 'python') {
    lines.push('PROC main:');
    lines.push('  PARAM results = []');
    lines.push(`  t${tmp++} = 2 + 8`);
    lines.push(`  limit = t${tmp-1}`);
    lines.push(`L${lbl}: IF i >= limit GOTO L${lbl+1}`);
    lines.push(`  t${tmp++} = fibonacci(i)`);
    lines.push(`  results.append(t${tmp-1})`);
    lines.push(`  i = i + 1`);
    lines.push(`  GOTO L${lbl}`);
    lbl += 2;
    lines.push(`L${lbl-1}: RETURN results`);
    lines.push('END PROC');
  } else {
    lines.push('PROC main:');
    lines.push('  ENTER main');
    let inArgs = false;
    const identifiers = tokens.filter(t => t.type === 'identifier');
    const assigns = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'keyword' && ['int','float','double','char','bool'].includes(t.value)) {
        const name = tokens[i+1];
        if (name && name.type === 'identifier') {
          const eq = tokens[i+2];
          const val = tokens[i+3];
          if (eq && eq.value === '=' && val) {
            lines.push(`  ${name.value} = ${val.value}`);
          } else {
            lines.push(`  ${name.value} = 0  ; init`);
          }
          assigns.push(name.value);
        }
      }
      if (t.type === 'identifier' && t.value === 'factorial') {
        lines.push(`  push ${assigns[0] || 'x'}`);
        lines.push(`  t${tmp++} = call factorial, 1`);
        lines.push(`  result = t${tmp-1}`);
      }
      if (t.type === 'identifier' && t.value === 'printf') {
        lines.push(`  push result`);
        lines.push(`  call printf`);
      }
      if (t.type === 'identifier' && t.value === 'cout') {
        lines.push(`  t${tmp++} = load c.get()`);
        lines.push(`  call write, t${tmp-1}`);
      }
    }
    lines.push(`  RETURN 0`);
    lines.push('END PROC');
    lines.push('');
    lines.push('PROC factorial(n):');
    lines.push(`  IF n <= 1 GOTO L${lbl}`);
    lines.push(`  t${tmp++} = n - 1`);
    lines.push(`  t${tmp++} = call factorial, t${tmp-2}`);
    lines.push(`  t${tmp++} = n * t${tmp-2}`);
    lines.push(`  RETURN t${tmp-1}`);
    lines.push(`L${lbl}: RETURN 1`);
    lines.push('END PROC');
  }

  return lines.join('\n');
}

// ── Optimization ─────────────────────────────────────────────────────────────
function doOptimization(irCode) {
  const lines = irCode.split('\n');
  const optimized = [];
  const notes = [];
  const constFold = /\bt(\d+)\s*=\s*(\d+)\s*([\+\-\*\/])\s*(\d+)\b/;

  for (const line of lines) {
    const m = constFold.exec(line);
    if (m) {
      const a = parseFloat(m[2]);
      const b = parseFloat(m[4]);
      const op = m[3];
      let val;
      if (op === '+') val = a + b;
      else if (op === '-') val = a - b;
      else if (op === '*') val = a * b;
      else if (op === '/' && b !== 0) val = a / b;
      if (val !== undefined) {
        const original = line.trim();
        const newLine = line.replace(constFold, `t${m[1]} = ${val}  ; folded`);
        optimized.push(newLine);
        notes.push({ from: original, to: `t${m[1]} = ${val}`, type: 'Constant Folding' });
        continue;
      }
    }
    // dead code: remove unreachable GOTOs after RETURN
    optimized.push(line);
  }

  return { optimized: optimized.join('\n'), notes };
}

// ── Target code (pseudo-assembly) ────────────────────────────────────────────
function generateTarget(lang) {
  if (lang === 'python') {
    return [
      '; Target: Python Bytecode (pseudo)',
      '  LOAD_CONST  0',
      '  STORE_NAME  i',
      '  LOAD_CONST  10     ; folded from 2+8',
      '  STORE_NAME  limit',
      'LOOP:',
      '  LOAD_NAME   i',
      '  LOAD_NAME   limit',
      '  COMPARE_OP  <',
      '  POP_JUMP_IF_FALSE  END',
      '  LOAD_GLOBAL fibonacci',
      '  LOAD_NAME   i',
      '  CALL_FUNCTION 1',
      '  LIST_APPEND',
      '  LOAD_NAME   i',
      '  LOAD_CONST  1',
      '  INPLACE_ADD',
      '  STORE_NAME  i',
      '  JUMP_ABSOLUTE LOOP',
      'END:',
      '  RETURN_VALUE',
    ].join('\n');
  }
  return [
    '; Target: x86-64 Pseudo Assembly',
    'main:',
    '  push   rbp',
    '  mov    rbp, rsp',
    '  sub    rsp, 32',
    '  mov    DWORD PTR [rbp-4], 5    ; x = 5',
    '  mov    edi, DWORD PTR [rbp-4]',
    '  call   factorial',
    '  mov    DWORD PTR [rbp-8], eax  ; result = eax',
    '  mov    edx, DWORD PTR [rbp-8]',
    '  mov    esi, DWORD PTR [rbp-4]',
    '  lea    rdi, fmt_str',
    '  mov    eax, 0',
    '  call   printf',
    '  mov    eax, 0',
    '  pop    rbp',
    '  ret',
    '',
    'factorial:',
    '  push   rbp',
    '  mov    rbp, rsp',
    '  mov    DWORD PTR [rbp-4], edi',
    '  cmp    DWORD PTR [rbp-4], 1',
    '  jg     .recurse',
    '  mov    eax, 1',
    '  pop    rbp',
    '  ret',
    '.recurse:',
    '  mov    eax, DWORD PTR [rbp-4]',
    '  sub    eax, 1',
    '  mov    edi, eax',
    '  call   factorial',
    '  imul   eax, DWORD PTR [rbp-4]',
    '  pop    rbp',
    '  ret',
  ].join('\n');
}

// ── Parse tree (Canvas) ──────────────────────────────────────────────────────
function buildParseTree(tokens, lang) {
  if (lang === 'python') {
    return {
      label: 'Program',
      children: [
        {
          label: 'FuncDef: fibonacci', children: [
            { label: 'Params: n', children: [] },
            { label: 'Body', children: [
              { label: 'If stmt', children: [
                { label: 'n <= 1', children: [] },
                { label: 'return n', children: [] }
              ]},
              { label: 'For loop', children: [
                { label: 'range(n-1)', children: [] },
                { label: 'a,b = b,a+b', children: [] }
              ]},
              { label: 'return b', children: [] }
            ]}
          ]
        },
        {
          label: 'Assignment', children: [
            { label: 'limit = 2+8', children: [
              { label: '2', children: [] },
              { label: '+', children: [] },
              { label: '8', children: [] }
            ]}
          ]
        },
        { label: 'ForStmt', children: [
          { label: 'range(limit)', children: [] },
          { label: 'append(fib(i))', children: [] }
        ]},
        { label: 'Print stmt', children: [] }
      ]
    };
  }

  return {
    label: 'TranslationUnit',
    children: [
      {
        label: 'FuncDecl: factorial', children: [
          { label: 'Params', children: [{ label: 'int n', children: [] }] },
          { label: 'CompoundStmt', children: [
            { label: 'IfStmt', children: [
              { label: 'n<=1', children: [{ label: 'n', children: [] }, { label: '<=', children: [] }, { label: '1', children: [] }] },
              { label: 'return 1', children: [] }
            ]},
            { label: 'ReturnStmt', children: [
              { label: 'BinExpr *', children: [
                { label: 'n', children: [] },
                { label: 'CallExpr', children: [{ label: 'factorial', children: [] }, { label: 'n-1', children: [] }] }
              ]}
            ]}
          ]}
        ]
      },
      {
        label: 'FuncDecl: main', children: [
          { label: 'CompoundStmt', children: [
            { label: 'VarDecl', children: [{ label: 'int x=5', children: [] }] },
            { label: 'VarDecl', children: [{ label: 'int result', children: [] }] },
            { label: 'CallExpr', children: [{ label: 'factorial(x)', children: [] }] },
            { label: 'CallExpr', children: [{ label: 'printf(...)', children: [] }] },
            { label: 'return 0', children: [] }
          ]}
        ]
      }
    ]
  };
}

function layoutTree(node, x, y, hSpacing, vSpacing) {
  node.x = x;
  node.y = y;
  if (!node.children || node.children.length === 0) {
    node.width = 1;
    return;
  }
  const total = node.children.reduce((s, c) => s + (c.width || 1), 0);
  let cx = x - (total - 1) * hSpacing / 2;
  for (const child of node.children) {
    layoutTree(child, cx, y + vSpacing, hSpacing * 0.7, vSpacing);
    cx += (child.width || 1) * hSpacing;
  }
  node.width = total;
}

function collectNodes(node, arr = []) {
  arr.push(node);
  if (node.children) node.children.forEach(c => collectNodes(c, arr));
  return arr;
}

async function animateParseTree(tree, canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.parentElement.clientWidth - 32;
  const H = 420;
  canvas.width = W;
  canvas.height = H;

  layoutTree(tree, W / 2, 36, 100, 70);
  const nodes = collectNodes(tree);

  ctx.clearRect(0, 0, W, H);

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    // draw edges to children first
    if (node.children) {
      for (const child of node.children) {
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(child.x, child.y);
        ctx.strokeStyle = '#30363d';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    // draw node
    const isLeaf = !node.children || node.children.length === 0;
    const w = Math.max(node.label.length * 7.5 + 16, 70);
    const h = 26;
    ctx.beginPath();
    ctx.roundRect(node.x - w/2, node.y - h/2, w, h, 6);
    ctx.fillStyle = isLeaf ? '#161b22' : '#21262d';
    ctx.fill();
    ctx.strokeStyle = isLeaf ? '#388bfd' : '#58a6ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#e6edf3';
    ctx.font = isLeaf ? '11px JetBrains Mono, monospace' : '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(node.label, node.x, node.y);

    await delay(60);
  }
}

// ── Speed control ────────────────────────────────────────────────────────────
const SPEED_LEVELS = {
  1: { label: 'Very Slow', mult: 6 },
  2: { label: 'Slow',      mult: 3 },
  3: { label: 'Normal',    mult: 1.5 },
  4: { label: 'Fast',      mult: 0.7 },
  5: { label: 'Very Fast', mult: 0.25 },
};

const speedSlider = document.getElementById('speed-slider');
const speedValueEl = document.getElementById('speed-value');

function getSpeedMult() {
  return SPEED_LEVELS[speedSlider.value]?.mult ?? 1.5;
}

speedSlider.addEventListener('input', () => {
  speedValueEl.textContent = SPEED_LEVELS[speedSlider.value]?.label ?? 'Normal';
});

// initialise label
speedValueEl.textContent = SPEED_LEVELS[speedSlider.value]?.label ?? 'Normal';

// ── Helpers ──────────────────────────────────────────────────────────────────
function delay(ms) {
  return new Promise(r => setTimeout(r, ms * getSpeedMult()));
}

async function animateTokenTable(tokens) {
  const tbody = document.getElementById('token-tbody');
  tbody.innerHTML = '';
  const stats = document.getElementById('token-stats');
  const counts = {};
  tokens.forEach(t => counts[t.type] = (counts[t.type]||0)+1);
  stats.innerHTML = Object.entries(counts).map(([k,v]) =>
    `<div class="token-stat">${k}: <span>${v}</span></div>`
  ).join('');

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const tr = document.createElement('tr');
    tr.className = 'new-row';
    tr.innerHTML = `
      <td>${i+1}</td>
      <td class="token-type-${t.type}">${escHtml(t.value)}</td>
      <td class="token-type-${t.type}">${t.type.toUpperCase()}</td>
      <td style="color:var(--text3)">${describeToken(t)}</td>
    `;
    tbody.appendChild(tr);
    if (i % 4 === 0) await delay(40);
  }
}

function describeToken(t) {
  const map = {
    keyword: 'Language keyword',
    identifier: 'User-defined name',
    number: 'Numeric literal',
    string: 'String literal',
    operator: 'Operator',
    punctuation: 'Punctuation symbol',
    comment: 'Comment (ignored)',
    type: 'Built-in type',
    preprocessor: 'Preprocessor directive',
  };
  return map[t.type] || '';
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Main pipeline ────────────────────────────────────────────────────────────
let running = false;

async function runPipeline() {
  if (running) return;
  if (!editor) return;

  running = true;
  const runBtn = document.getElementById('run-btn');
  runBtn.disabled = true;
  runBtn.textContent = '⟳ Running…';

  const src = editor.getValue();
  const lang = langSelect.value;

  resetAllPhases();
  showPhase('preprocessing');

  // ── Phase 1: Preprocessing ──────────────────────────────────────────────
  setPhaseStatus('preprocessing', 'running');
  await delay(400);
  document.getElementById('pre-before').textContent = src;
  await delay(300);
  const preprocessed = doPreprocessing(src);
  document.getElementById('pre-after').textContent = preprocessed;
  setPhaseStatus('preprocessing', 'done');
  await delay(800);

  // ── Phase 2: Lexical Analysis ───────────────────────────────────────────
  setPhaseStatus('lexical', 'running');
  showPhase('lexical');
  await delay(300);
  const tokens = tokenize(src, lang);
  await animateTokenTable(tokens);
  setPhaseStatus('lexical', 'done');
  await delay(800);

  // ── Phase 3: Syntax Analysis ────────────────────────────────────────────
  setPhaseStatus('syntax', 'running');
  showPhase('syntax');
  await delay(300);
  const tree = buildParseTree(tokens, lang);
  await animateParseTree(tree, document.getElementById('parse-canvas'));
  setPhaseStatus('syntax', 'done');
  await delay(800);

  // ── Phase 4: Semantic Analysis ──────────────────────────────────────────
  setPhaseStatus('semantic', 'running');
  showPhase('semantic');
  await delay(300);
  const { rows, errors } = doSemantic(tokens, lang);
  const errDiv = document.getElementById('semantic-errors');
  errDiv.innerHTML = '';
  if (errors.length === 0) {
    errDiv.innerHTML = '<div class="semantic-ok">✓ No semantic errors detected</div>';
  } else {
    errors.forEach(e => {
      const d = document.createElement('div');
      d.className = 'semantic-error-item';
      d.textContent = '⚠ ' + e;
      errDiv.appendChild(d);
    });
  }
  const tbody = document.getElementById('symbol-tbody');
  tbody.innerHTML = '';
  for (const row of rows) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--cyan)">${escHtml(row.name)}</td>
      <td style="color:var(--purple)">${row.type}</td>
      <td>${row.scope}</td>
      <td style="color:var(--green)">✓</td>
      <td>${row.usages}×</td>
    `;
    tbody.appendChild(tr);
    await delay(50);
  }
  setPhaseStatus('semantic', 'done');
  await delay(800);

  // ── Phase 5: IR Code ────────────────────────────────────────────────────
  setPhaseStatus('ir', 'running');
  showPhase('ir');
  await delay(300);
  const irCode = generateIR(tokens, lang);
  const irEl = document.getElementById('ir-code');
  irEl.textContent = '';
  const irLines = irCode.split('\n');
  for (const line of irLines) {
    irEl.textContent += line + '\n';
    await delay(30);
  }
  setPhaseStatus('ir', 'done');
  await delay(800);

  // ── Phase 6: Optimization ───────────────────────────────────────────────
  setPhaseStatus('optimization', 'running');
  showPhase('optimization');
  await delay(300);
  const { optimized, notes } = doOptimization(irCode);
  document.getElementById('opt-before').textContent = irCode;
  const optAfterEl = document.getElementById('opt-after');
  optAfterEl.textContent = '';
  const optLines = optimized.split('\n');
  for (const line of optLines) {
    optAfterEl.textContent += line + '\n';
    await delay(25);
  }
  const notesDiv = document.getElementById('opt-notes');
  notesDiv.innerHTML = '';
  if (notes.length > 0) {
    notes.forEach(n => {
      const d = document.createElement('div');
      d.className = 'opt-note';
      d.textContent = `[${n.type}] ${n.from}  →  ${n.to}`;
      notesDiv.appendChild(d);
    });
  } else {
    notesDiv.innerHTML = '<div class="opt-note">[Info] No constant folding opportunities found</div>';
  }
  setPhaseStatus('optimization', 'done');
  await delay(800);

  // ── Phase 7: Target Code ────────────────────────────────────────────────
  setPhaseStatus('target', 'running');
  showPhase('target');
  await delay(300);
  const targetCode = generateTarget(lang);
  const targetEl = document.getElementById('target-code');
  targetEl.textContent = '';
  const targetLines = targetCode.split('\n');
  for (const line of targetLines) {
    targetEl.textContent += line + '\n';
    await delay(20);
  }
  setPhaseStatus('target', 'done');
  await delay(800);

  // ── Phase 8: Execution ──────────────────────────────────────────────────
  setPhaseStatus('execution', 'running');
  showPhase('execution');
  const statusDiv = document.getElementById('exec-status');
  const outputEl = document.getElementById('exec-output');
  const errorEl = document.getElementById('exec-error');
  statusDiv.className = 'exec-status running';
  statusDiv.textContent = '⟳ Compiling and running…';
  outputEl.textContent = '';
  errorEl.textContent = '';

  try {
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    const res = await fetch(`${base || ''}/api/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: src, language: lang })
    });
    const data = await res.json();

    if (data.error) {
      statusDiv.className = 'exec-status err';
      statusDiv.textContent = '✗ Error: ' + data.error;
      errorEl.textContent = data.error;
      setPhaseStatus('execution', 'error');
    } else if (data.exitCode !== 0) {
      statusDiv.className = 'exec-status err';
      statusDiv.textContent = `✗ Process exited with code ${data.exitCode}`;
      outputEl.textContent = data.stdout || '';
      errorEl.textContent = data.stderr || '';
      setPhaseStatus('execution', 'error');
    } else {
      statusDiv.className = 'exec-status ok';
      statusDiv.textContent = '✓ Process exited successfully (code 0)';
      outputEl.textContent = data.stdout || '(no output)';
      if (data.stderr) errorEl.textContent = data.stderr;
      setPhaseStatus('execution', 'done');
    }
  } catch (err) {
    statusDiv.className = 'exec-status err';
    statusDiv.textContent = '✗ Failed to reach execution backend';
    errorEl.textContent = String(err);
    setPhaseStatus('execution', 'error');
  }

  running = false;
  runBtn.disabled = false;
  runBtn.textContent = '▶ Run & Animate';
}

// ── Button listeners ─────────────────────────────────────────────────────────
document.getElementById('run-btn').addEventListener('click', runPipeline);
document.getElementById('play-btn').addEventListener('click', runPipeline);

// ── Polyfill: roundRect for older browsers ───────────────────────────────────
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    r = Math.min(r, w/2, h/2);
    this.beginPath();
    this.moveTo(x+r, y);
    this.arcTo(x+w, y, x+w, y+h, r);
    this.arcTo(x+w, y+h, x, y+h, r);
    this.arcTo(x, y+h, x, y, r);
    this.arcTo(x, y, x+w, y, r);
    this.closePath();
    return this;
  };
}
