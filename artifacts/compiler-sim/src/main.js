// Visual Compiler Simulator — Main Script

// ── Speed control (must be first — used by all delay() calls) ────────────────
const SPEED_LEVELS = {
  1: { label: 'Very Slow', mult: 8 },
  2: { label: 'Slow',      mult: 4 },
  3: { label: 'Normal',    mult: 2 },
  4: { label: 'Fast',      mult: 0.8 },
  5: { label: 'Very Fast', mult: 0.2 },
};

const speedSlider = document.getElementById('speed-slider');
const speedValueEl = document.getElementById('speed-value');

speedSlider.addEventListener('input', () => {
  speedValueEl.textContent = SPEED_LEVELS[speedSlider.value]?.label ?? 'Normal';
});
speedValueEl.textContent = SPEED_LEVELS[speedSlider.value]?.label ?? 'Normal';

function getSpeedMult() {
  return SPEED_LEVELS[speedSlider.value]?.mult ?? 2;
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms * getSpeedMult()));
}

// ─────────────────────────────────────────────────────────────────────────────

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

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];

    // For loops
    if (t.value === 'for') {
      lines.push(`L${lbl}:`);
      lines.push(`  IF i >= n GOTO L${lbl+1}`);
      lines.push(`  ...`);
      lines.push(`  GOTO L${lbl}`);
      lines.push(`L${lbl+1}:`);
      lbl += 2;
      continue;
    }

    // While loops
    if (t.value === 'while') {
      lines.push(`L${lbl}:`);
      lines.push(`  IF cond GOTO L${lbl+1}`);
      lines.push(`  ...`);
      lines.push(`  GOTO L${lbl}`);
      lines.push(`L${lbl+1}:`);
      lbl += 2;
      continue;
    }

    // If stmt
    if (t.value === 'if') {
      lines.push(`  IF cond GOTO L${lbl}`);
      lines.push(`  ...`);
      lines.push(`L${lbl}:`);
      lbl += 1;
      continue;
    }

    // Assignment
    if (t.type === 'identifier' && i + 1 < tokens.length && tokens[i+1].value === '=') {
      const left = t.value;
      let j = i + 2;
      let exprTokens = [];
      while (j < tokens.length && ![';', '\n'].includes(tokens[j].value) && tokens[j].type !== 'keyword' && tokens[j].value !== '{') {
        if (tokens[j].type !== 'comment') {
           exprTokens.push(tokens[j]);
        }
        j++;
      }
      
      if (exprTokens.length === 3 && exprTokens[1].type === 'operator') {
         lines.push(`  t${tmp} = ${exprTokens[0].value} ${exprTokens[1].value} ${exprTokens[2].value}`);
         lines.push(`  ${left} = t${tmp}`);
         tmp++;
      } else if (exprTokens.length > 0) {
         lines.push(`  ${left} = ${exprTokens.map(x=>x.value).join(' ')}`);
      }
      i = j - 1; // don't skip the boundary token
      continue;
    }
  }

  if (lines.length <= 3) {
     lines.push("  ; No recognizable IR operations generated");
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
function generateTarget(tokens, lang) {
  const lines = [];
  lines.push('; Target: Pseudo Assembly');
  lines.push('main:');

  let lbl = 1;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];

    // For loops
    if (t.value === 'for') {
      lines.push(`L${lbl}:`);
      lines.push(`  CMP i, n`);
      lines.push(`  JGE L${lbl+1}`);
      lines.push(`  ...`);
      lines.push(`  JMP L${lbl}`);
      lines.push(`L${lbl+1}:`);
      lbl += 2;
      continue;
    }

    // While loops
    if (t.value === 'while') {
      lines.push(`L${lbl}:`);
      lines.push(`  CMP cond, 0`);
      lines.push(`  JE L${lbl+1}`);
      lines.push(`  ...`);
      lines.push(`  JMP L${lbl}`);
      lines.push(`L${lbl+1}:`);
      lbl += 2;
      continue;
    }

    // If stmt
    if (t.value === 'if') {
      lines.push(`  CMP x, y`);
      lines.push(`  JLE L${lbl}`);
      lines.push(`  ...`);
      lines.push(`L${lbl}:`);
      lbl += 1;
      continue;
    }

    // Assignment
    if (t.type === 'identifier' && i + 1 < tokens.length && tokens[i+1].value === '=') {
      const left = t.value;
      let j = i + 2;
      let exprTokens = [];
      while (j < tokens.length && ![';', '\n'].includes(tokens[j].value) && tokens[j].type !== 'keyword' && tokens[j].value !== '{') {
        if (tokens[j].type !== 'comment') {
           exprTokens.push(tokens[j]);
        }
        j++;
      }
      
      if (exprTokens.length === 3 && exprTokens[1].type === 'operator') {
         lines.push(`  MOV ${left}, ${exprTokens[0].value}`);
         if (exprTokens[1].value === '+') lines.push(`  ADD ${left}, ${exprTokens[2].value}`);
         else if (exprTokens[1].value === '-') lines.push(`  SUB ${left}, ${exprTokens[2].value}`);
         else if (exprTokens[1].value === '*') lines.push(`  MUL ${left}, ${exprTokens[2].value}`);
         else if (exprTokens[1].value === '/') lines.push(`  DIV ${left}, ${exprTokens[2].value}`);
         else lines.push(`  OP ${left}, ${exprTokens[2].value}`);
      } else if (exprTokens.length > 0) {
         lines.push(`  MOV ${left}, ${exprTokens[0].value}`);
      }
      i = j - 1;
      continue;
    }
  }

  lines.push('  RET');
  return lines.join('\n');
}

// ── Parse tree (Canvas) ──────────────────────────────────────────────────────
function buildParseTree(tokens, lang) {
  const root = { label: 'Program', children: [] };
  let i = 0;
  
  while (i < tokens.length) {
    const t = tokens[i];
    
    // Skip formatting tokens
    if (t.type === 'comment' || t.type === 'preprocessor') {
      i++;
      continue;
    }

    // Function detection
    if ((lang === 'python' && t.value === 'def') || 
        (lang !== 'python' && t.type === 'type' && i + 1 < tokens.length && tokens[i+1].type === 'identifier')) {
      
      let fnName = "";
      if (lang === 'python') {
        fnName = tokens[i+1] ? tokens[i+1].value : 'func';
        i += 2;
      } else {
        fnName = tokens[i+1].value;
        i += 2;
      }
      
      const fnNode = { label: `Function: ${fnName}`, children: [] };
      root.children.push(fnNode);
      continue;
    }

    // For loop
    if (t.value === 'for') {
      root.children.push({ label: 'ForStmt', children: [] });
      i++;
      continue;
    }

    // While loop
    if (t.value === 'while') {
      root.children.push({ label: 'WhileStmt', children: [] });
      i++;
      continue;
    }

    // If statement
    if (t.value === 'if') {
      const ifNode = { label: 'IfStmt', children: [] };
      if (i + 1 < tokens.length && tokens[i+1].value === '(') {
        // C/C++ style if
        let j = i + 2;
        let cond = "";
        while (j < tokens.length && tokens[j].value !== ')') {
          cond += tokens[j].value + " ";
          j++;
        }
        if (cond.trim()) {
           ifNode.children.push({ label: `cond: ${cond.trim()}`, children: [] });
        }
        i = j + 1;
      } else {
        // Python style if
        let j = i + 1;
        let cond = "";
        while (j < tokens.length && tokens[j].value !== ':') {
          cond += tokens[j].value + " ";
          j++;
        }
        if (cond.trim()) {
           ifNode.children.push({ label: `cond: ${cond.trim()}`, children: [] });
        }
        i = j + 1;
      }
      root.children.push(ifNode);
      continue;
    }

    // Assignment
    if (t.type === 'identifier' && i + 1 < tokens.length && tokens[i+1].value === '=') {
      const assignNode = { label: 'Assignment', children: [ { label: t.value, children: [] } ] };
      
      let j = i + 2;
      let exprTokens = [];
      while (j < tokens.length && ![';', '\n'].includes(tokens[j].value) && tokens[j].type !== 'keyword' && tokens[j].value !== '{') {
        if (tokens[j].type !== 'comment') {
           exprTokens.push(tokens[j]);
        }
        j++;
      }
      
      if (exprTokens.length === 3 && exprTokens[1].type === 'operator') {
         // a = b + c
         assignNode.children.push({
           label: exprTokens[1].value,
           children: [
             { label: exprTokens[0].value, children: [] },
             { label: exprTokens[2].value, children: [] }
           ]
         });
      } else if (exprTokens.length > 0) {
         assignNode.children.push({ label: exprTokens.map(x=>x.value).join(' '), children: [] });
      }
      
      root.children.push(assignNode);
      i = j;
      continue;
    }

    // Print/Other calls
    if (t.type === 'identifier' && ['print', 'printf', 'cout'].includes(t.value)) {
       root.children.push({ label: 'PrintStmt', children: [] });
       let j = i + 1;
       while(j < tokens.length && ![';', '\n'].includes(tokens[j].value)) j++;
       i = j;
       continue;
    }

    // Return
    if (t.value === 'return') {
      root.children.push({ label: 'ReturnStmt', children: [] });
      let j = i + 1;
      while(j < tokens.length && ![';', '\n'].includes(tokens[j].value)) j++;
      i = j;
      continue;
    }

    i++;
  }

  // If root has no children (empty or we missed things), just add something
  if (root.children.length === 0) {
    root.children.push({ label: 'Empty/Unknown', children: [] });
  }

  return root;
}

function computeTreeWidths(node) {
  if (!node.children || node.children.length === 0) {
    node.width = 1;
    return;
  }
  let total = 0;
  for (const child of node.children) {
    computeTreeWidths(child);
    total += child.width;
  }
  node.width = total;
}

function layoutTree(node, x, y, hSpacing, vSpacing) {
  if (node.width === undefined) computeTreeWidths(node);
  
  node.x = x;
  node.y = y;
  
  if (!node.children || node.children.length === 0) {
    return;
  }
  
  let currentX = x - (node.width * hSpacing) / 2;
  for (const child of node.children) {
    let childX = currentX + (child.width * hSpacing) / 2;
    layoutTree(child, childX, y + vSpacing, hSpacing, vSpacing);
    currentX += child.width * hSpacing;
  }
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

    await delay(150);
  }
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
    await delay(70);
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
    await delay(120);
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
    await delay(100);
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
  const targetCode = generateTarget(tokens, lang);
  const targetEl = document.getElementById('target-code');
  targetEl.textContent = '';
  const targetLines = targetCode.split('\n');
  for (const line of targetLines) {
    targetEl.textContent += line + '\n';
    await delay(90);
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
