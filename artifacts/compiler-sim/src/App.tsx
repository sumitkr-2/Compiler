import { Switch, Route, Router as WouterRouter } from "wouter";
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

// Simple lexer for Python subset
function lexer(code) {
  const tokens = [];
  const lines = code.split('\n');
  let lineNum = 0;
  
  for (const line of lines) {
    lineNum++;
    let pos = 0;
    while (pos < line.length) {
      const ch = line[pos];
      
      // Skip whitespace/indent
      if (/\s/.test(ch)) {
        pos++;
        continue;
      }
      
      // Keywords
      if (line.slice(pos).match(/^def\b/)) {
        tokens.push({type: 'DEF', value: 'def', line: lineNum, pos});
        pos += 3;
        continue;
      }
      if (line.slice(pos).match(/^if\b/)) {
        tokens.push({type: 'IF', value: 'if', line: lineNum, pos});
        pos += 2;
        continue;
      }
      if (line.slice(pos).match(/^return\b/)) {
        tokens.push({type: 'RETURN', value: 'return', line: lineNum, pos});
        pos += 6;
        continue;
      }
      if (line.slice(pos).match(/^while\b/)) {
        tokens.push({type: 'WHILE', value: 'while', line: lineNum, pos});
        pos += 5;
        continue;
      }
      
      // Operators
      if ('=+-*/()<=:'.includes(ch)) {
        tokens.push({type: 'OP', value: ch, line: lineNum, pos});
        pos++;
        continue;
      }
      
      // Numbers
      const numMatch = line.slice(pos).match(/^(\d+)/);
      if (numMatch) {
        tokens.push({type: 'NUMBER', value: numMatch[1], line: lineNum, pos});
        pos += numMatch[0].length;
        continue;
      }
      
      // Identifiers
      const idMatch = line.slice(pos).match(/^([a-zA-Z_][a-zA-Z0-9_]*)/);
      if (idMatch) {
        tokens.push({type: 'ID', value: idMatch[1], line: lineNum, pos});
        pos += idMatch[0].length;
        continue;
      }
      
      throw new Error(`Lexer error at line ${lineNum}, col ${pos}: ${line[pos]}`);
    }
    tokens.push({type: 'NEWLINE', value: '\\n', line: lineNum, pos});
  }
  return tokens;
}

// Stateless recursive descent parser - pos tracking
function parser(tokens) {
  try {
    const {node} = parseProgram(tokens, 0);
    return node;
  } catch (e) {
    throw new Error(`Parse error: ${e.message}`);
  }
}

function parseProgram(tokens, pos) {
  let newPos = pos;
  const children = [];
  while (newPos < tokens.length) {
    const {node: stmt, pos: p} = parseStatement(tokens, newPos);
    children.push(stmt);
    newPos = p;
    if (tokens[newPos]?.type === 'NEWLINE') newPos++;
  }
  return {node: {type: 'Program', children}, pos: newPos};
}

function parseStatement(tokens, pos) {
  const tok = tokens[pos];
  if (!tok) throw new Error('Unexpected end of input');
  
  if (tok.type === 'DEF') {
    return parseDef(tokens, pos);
  } else if (tok.type === 'IF') {
    return parseIf(tokens, pos);
  } else if (tok.type === 'WHILE') {
    return parseWhile(tokens, pos);
  } else if (tok.type === 'RETURN') {
    return parseReturn(tokens, pos);
  } else if (tok.type === 'ID') {
    return parseAssign(tokens, pos);
  } else {
    throw new Error(`Unexpected token in statement: ${tok.value}`);
  }
}

function parseDef(tokens, pos) {
  let newPos = pos;
  const tok = tokens[newPos];
  newPos++; // def
  
  // name
  const nameTok = expectToken(tokens, newPos, 'ID');
  newPos = nameTok.pos + 1;
  
  // ( params )
  expectToken(tokens, newPos, 'OP', '(');
  newPos++;
  const params = [];
  while (!isToken(tokens, newPos, 'OP', ')')) {
    const paramTok = expectToken(tokens, newPos, 'ID');
    params.push(paramTok.value);
    newPos = paramTok.pos + 1;
    if (isToken(tokens, newPos, 'OP', ',')) newPos++;
  }
  newPos++; // )
  
  expectToken(tokens, newPos, 'OP', ':');
  newPos++;
  
  const {node: body, pos: bodyPos} = parseBlock(tokens, newPos);
  newPos = bodyPos;
  
  return {node: {type: 'FunctionDef', name: nameTok.value, params, body}, pos: newPos};
}

function parseIf(tokens, pos) {
  let newPos = pos + 1; // if
  const {node: condition, pos: condPos} = parseExpr(tokens, newPos);
  newPos = condPos;
  expectToken(tokens, newPos, 'OP', ':');
  newPos++;
  const {node: body, pos: bodyPos} = parseBlock(tokens, newPos);
  return {node: {type: 'If', condition, body}, pos: bodyPos};
}

function parseWhile(tokens, pos) {
  let newPos = pos + 1; // while
  const {node: condition, pos: condPos} = parseExpr(tokens, newPos);
  newPos = condPos;
  expectToken(tokens, newPos, 'OP', ':');
  newPos++;
  const {node: body, pos: bodyPos} = parseBlock(tokens, newPos);
  return {node: {type: 'While', condition, body}, pos: bodyPos};
}

function parseReturn(tokens, pos) {
  let newPos = pos + 1; // return
  const {node: expr, pos: exprPos} = parseExpr(tokens, newPos);
  newPos = exprPos;
  expectNewline(tokens, newPos);
  return {node: {type: 'Return', expr}, pos: newPos};
}

function parseAssign(tokens, pos) {
  const idTok = tokens[pos];
  let newPos = pos + 1;
  expectToken(tokens, newPos, 'OP', '=');
  newPos++;
  const {node: right, pos: rightPos} = parseExpr(tokens, newPos);
  newPos = rightPos;
  expectNewline(tokens, newPos);
  return {node: {type: 'Assign', left: idTok.value, right}, pos: newPos};
}

function parseExpr(tokens, pos) {
  let {node: left, pos: newPos} = parseTerm(tokens, pos);
  while (isToken(tokens, newPos, 'OP', '+') || isToken(tokens, newPos, 'OP', '-')) {
    const opTok = tokens[newPos];
    newPos++;
    const {node: right, pos: rightPos} = parseTerm(tokens, newPos);
    left = {type: 'BinaryOp', op: opTok.value, left, right};
    newPos = rightPos;
  }
  return {node: left, pos: newPos};
}

function parseTerm(tokens, pos) {
  let {node: left, pos: newPos} = parseFactor(tokens, pos);
  while (isToken(tokens, newPos, 'OP', '*') || isToken(tokens, newPos, 'OP', '/')) {
    const opTok = tokens[newPos];
    newPos++;
    const {node: right, pos: rightPos} = parseFactor(tokens, newPos);
    left = {type: 'BinaryOp', op: opTok.value, left, right};
    newPos = rightPos;
  }
  return {node: left, pos: newPos};
}

function parseFactor(tokens, pos) {
  const tok = tokens[pos];
  if (tok.type === 'NUMBER') {
    return {node: {type: 'Number', value: tok.value}, pos: pos + 1};
  } else if (tok.type === 'ID') {
    return {node: {type: 'Id', value: tok.value}, pos: pos + 1};
  } else if (tok.type === 'OP' && tok.value === '(') {
    const {node: expr, pos: exprPos} = parseExpr(tokens, pos + 1);
    expectToken(tokens, exprPos, 'OP', ')');
    return {node: expr, pos: exprPos + 1};
  }
  throw new Error(`Unexpected token in factor: ${tok?.value}`);
}

function parseBlock(tokens, pos) {
  // Skip to after newline/indent
  let newPos = pos;
  while (newPos < tokens.length && tokens[newPos].type === 'NEWLINE') newPos++;
  
  const children = [];
  while (newPos < tokens.length && tokens[newPos].type !== 'NEWLINE') {
    const {node: stmt, pos: stmtPos} = parseStatement(tokens, newPos);
    children.push(stmt);
    newPos = stmtPos;
  }
  return {node: {type: 'Block', children}, pos: newPos};
}

// Helper functions
function expectToken(tokens, pos, type, value = null) {
  const tok = tokens[pos];
  if (!tok) throw new Error('Unexpected end');
  if (type && tok.type !== type) throw new Error(`Expected ${type}, got ${tok.type}`);
  if (value !== null && tok.value !== value) throw new Error(`Expected ${value}, got ${tok.value}`);
  return tok;
}

function isToken(tokens, pos, type, value = null) {
  const tok = tokens[pos];
  if (!tok) return false;
  if (type && tok.type !== type) return false;
  if (value !== null && tok.value !== value) return false;
  return true;
}

function expectNewline(tokens, pos) {
  if (pos < tokens.length && tokens[pos].type === 'NEWLINE') return pos + 1;
  throw new Error('Expected newline');
}


type IRInstruction = {
  op: string;
  result?: string;
  arg1?: string;
  arg2?: string;
  label?: string;
  target?: string;
};

interface TempCounter {
  count: number;
}

// IR generator (structured objects)
function generateIR(ast: any, tempCounter: TempCounter): IRInstruction[] {
  const ir: IRInstruction[] = [];
  
  function freshTemp(): string {
    const temp = `t${tempCounter.count}`;
    tempCounter.count++;
    return temp;
  }
  
  function emit(instr: IRInstruction): void {
    ir.push(instr);
  }
  
  function getValue(node: any): string {
    if (node.type === 'Number') return node.value;
    if (node.type === 'Id') return node.value;
    return freshTemp(); // expressions get temps
  }
  
  function codegen(node: any): void {
    if (!node) return;
    
    switch (node.type) {
      case 'Program':
        node.children?.forEach(codegen);
        emit({ op: 'LABEL', label: 'main_start' });
        emit({ op: 'CALL', arg1: 'main' });
        emit({ op: 'HALT' });
        break;

      case 'FunctionDef':
        emit({ op: 'LABEL', label: node.name });
        node.params?.forEach((param: string) => {
          emit({ op: 'PARAM', arg1: param });
        });
        codegen(node.body);
        emit({ op: 'RET' });
        break;

      case 'Block':
        node.children?.forEach(codegen);
        break;

      case 'If':
        const ifLabel = `L_if_${tempCounter.count}`;
        const elseLabel = `L_else_${tempCounter.count}`;
        const endLabel = `L_end_if_${tempCounter.count}`;
        tempCounter.count += 3;
        
        const condTemp = freshTemp();
        codegen(node.condition);
        emit({ op: 'CMP', arg1: getValue(node.condition), arg2: '0' });
        emit({ op: 'JE', target: elseLabel });
        codegen(node.body);
        emit({ op: 'JMP', target: endLabel });
        emit({ op: 'LABEL', label: elseLabel });
        emit({ op: 'LABEL', label: endLabel });
        break;

      case 'While':
        const loopStart = `L_loop_${tempCounter.count}`;
        const loopEnd = `L_loopend_${tempCounter.count}`;
        tempCounter.count += 2;
        
        emit({ op: 'LABEL', label: loopStart });
        codegen(node.condition);
        emit({ op: 'CMP', arg1: getValue(node.condition), arg2: '0' });
        emit({ op: 'JE', target: loopEnd });
        codegen(node.body);
        emit({ op: 'JMP', target: loopStart });
        emit({ op: 'LABEL', label: loopEnd });
        break;

      case 'Return':
        codegen(node.expr);
        emit({ op: 'RET', arg1: getValue(node.expr) });
        break;

      case 'Assign':
        codegen(node.right);
        emit({ op: 'MOV', result: node.left, arg1: getValue(node.right) });
        break;

      case 'BinaryOp':
        codegen(node.left);
        codegen(node.right);
        const temp = freshTemp();
        emit({ 
          op: node.op.toUpperCase() as string, 
          arg1: getValue(node.left), 
          arg2: getValue(node.right), 
          result: temp 
        });
        break;

      case 'Number':
      case 'Id':
        break;

      default:
        console.warn('Unknown node type:', node.type);
    }
  }

  codegen(ast);
  return ir;
}

function semanticAnalyzer(ast: any) {
  const scopes: Map<string, any>[] = [];
  const errors: string[] = [];

  function currentScope() {
    return scopes[scopes.length - 1];
  }

  function enterScope() {
    scopes.push(new Map());
  }

  function exitScope() {
    scopes.pop();
  }

  function declare(name, type = 'var') {
    const scope = currentScope();
    if (scope.has(name)) {
      errors.push(`Duplicate declaration: ${name}`);
      return false;
    }
    scope.set(name, {type, declaredAt: scopes.length});
    return true;
  }

  function lookup(name) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) {
        return scopes[i].get(name);
      }
    }
    errors.push(`Undeclared variable: ${name}`);
    return null;
  }

  function checkNode(node) {
    if (!node) return;

    switch (node.type) {
      case 'Program':
      case 'Block':
        enterScope();
        node.children?.forEach(checkNode);
        exitScope();
        break;

      case 'FunctionDef':
        declare(node.name, 'function');
        enterScope();
        node.params.forEach(param => declare(param, 'param'));
        checkNode(node.body);
        exitScope();
        break;

      case 'Assign':
        checkNode(node.right);
        if (node.left) {
          const existing = lookup(node.left);
          if (!existing) {
            declare(node.left);
          }
        }
        break;

      case 'Id':
        lookup(node.value);
        break;

      case 'BinaryOp':
        checkNode(node.left);
        checkNode(node.right);
        break;

      case 'Number':
        break;

      default:
        node.children?.forEach(checkNode);
    }
  }

  enterScope(); // global scope
  checkNode(ast);
  exitScope();

  return {
    symbolTable: Array.from(scopes[0]?.entries() || []),
    errors
  };
}

  function exitScope() {
    scopes.pop();
  }

  function declare(name, type = 'var') {
    const scope = currentScope();
    if (scope.has(name)) {
      errors.push(`Duplicate declaration: ${name}`);
      return false;
    }
    scope.set(name, {type, declaredAt: scopes.length});
    return true;
  }

  function lookup(name) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) {
        return scopes[i].get(name);
      }
    }
    errors.push(`Undeclared variable: ${name}`);
    return null;
  }

  function checkNode(node) {
    if (!node) return;

    switch (node.type) {
      case 'Program':
      case 'Block':
        enterScope();
        node.children?.forEach(checkNode);
        exitScope();
        break;

      case 'FunctionDef':
        declare(node.name, 'function');
        enterScope();
        node.params.forEach(param => declare(param, 'param'));
        checkNode(node.body);
        exitScope();
        break;

      case 'Assign':
        const rightSym = checkNode(node.right);
        if (node.left) {
          const existing = lookup(node.left);
          if (!existing) {
            declare(node.left);
          }
        }
        break;

      case 'Id':
        lookup(node.value);
        break;

      case 'BinaryOp':
        checkNode(node.left);
        checkNode(node.right);
        break;

      case 'Number':
        break;

      default:
        node.children?.forEach(checkNode);
    }
  }

  checkNode(ast);

  return {
    symbolTable: Array.from(scopes[0].entries()), // global
    allScopes: scopes.map(s => Array.from(s.entries())),
    errors
  };
}



function optimizeIR(ir: IRInstruction[]): IRInstruction[] {
  if (!ir || ir.length === 0) return ir;
  
  let optimized = [...ir];
  
  // Pass 1: Constant folding
  optimized = optimized.map(instr => {
    if (['ADD', 'SUB', 'MUL', 'DIV'].includes(instr.op || '')) {
      const arg1Num = parseFloat(instr.arg1 || 'NaN');
      const arg2Num = parseFloat(instr.arg2 || 'NaN');
      
      if (!isNaN(arg1Num) && !isNaN(arg2Num)) {
        let result: number;
        switch (instr.op) {
          case 'ADD': result = arg1Num + arg2Num; break;
          case 'SUB': result = arg1Num - arg2Num; break;
          case 'MUL': result = arg1Num * arg2Num; break;
          case 'DIV': result = arg1Num / arg2Num; break;
          default: return instr;
        }
        return { op: 'CONST', result: instr.result, arg1: result.toString() };
      }
    }
    return instr;
  });
  
  // Pass 2: Dead code elimination - track live temps
  const usedTemps = new Set<string>();
  
  // Backward pass to find uses
  for (let i = optimized.length - 1; i >= 0; i--) {
    const instr = optimized[i];
    if (instr.arg1?.startsWith('t') || instr.arg2?.startsWith('t')) {
      if (instr.arg1?.startsWith('t')) usedTemps.add(instr.arg1);
      if (instr.arg2?.startsWith('t')) usedTemps.add(instr.arg2);
    }
  }
  
  // Forward pass - remove unused definitions
  optimized = optimized.filter(instr => {
    if (['MOV', 'ADD', 'SUB', 'MUL', 'DIV', 'CONST'].includes(instr.op || '')) {
      return usedTemps.has(instr.result || '');
    }
    return true;
  });
  
  return optimized;
}

function generateTarget(optIr) {
  if (!optIr || optIr.length === 0) return [];
  
  const target = [];
  let regCount = 1;
  
  function freshReg() {
    return `R${regCount++}`;
  }
  
  optIr.forEach(line => {
    if (line.match(/^t\d+ = /)) {
      const match = line.match(/^t(\d+) = (.*)$/);
      if (match) {
        const temp = `t${match[1]}`;
        const rhs = match[2].trim();
        if (rhs.match(/^\d+$/)) {
          const r = freshReg();
          target.push(`LOADI ${r}, ${rhs}`);
          target.push(`STORE ${temp}, ${r}`);
        } else {
          const binMatch = rhs.match(/^(\w+) ([+\-*\/]) (\w+)$/);
          if (binMatch) {
            const [, left, op, right] = binMatch;
            const r1 = freshReg();
            const r2 = freshReg();
            target.push(`LOAD ${r1}, ${left}`);
            target.push(`LOAD ${r2}, ${right}`);
            target.push(`${op.toUpperCase()} ${r1}, ${r2}`);
            target.push(`STORE ${temp}, ${r1}`);
          } else {
            const r = freshReg();
            target.push(`LOAD ${r}, ${rhs}`);
            target.push(`STORE ${temp}, ${r}`);
          }
        }
      }
    } else if (line.match(/^func /)) {
      target.push(line.replace('func', '.func'));
    } else if (line.match(/^end /)) {
      target.push(line.replace('end', '.end'));
    } else if (line.match(/^if /)) {
      const match = line.match(/^if (.*?) goto (L\d+)$/);
      if (match) {
        target.push(`CMP ${match[1]}, 0`);
        target.push(`JZ ${match[2]}`);
      }
    } else if (line.match(/^goto /)) {
      target.push(line.replace('goto', 'JMP'));
    } else if (line.match(/^return /)) {
      target.push(line.replace('return', 'RET'));
    } else if (line.match(/^(L\d+):$/)) {
      target.push(line);
    } else {
      target.push(`; ${line}`);
    }
  });
  
  return target;
}

      case 'While':
        const loopStart = `L${ir.length}`;
        const loopEnd = `L${ir.length + 1}`;
        emit(`${loopStart}:`);
        codegen(node.condition);
        emit(`if not ${node.condition.left?.value} goto ${loopEnd}`);
        codegen(node.body);
        emit(`goto ${loopStart}`);
        emit(`${loopEnd}:`);
        break;
      case 'Return':
        codegen(node.expr);
        emit(`return ${node.expr.value || node.expr.left?.value || 'void'}`);
        break;
      case 'Assign':
        codegen(node.right);
        emit(`${node.left} = ${node.right.value || node.right.left?.value || node.right.right?.value}`);
        break;
      case 'BinaryOp':
        codegen(node.left);
        codegen(node.right);
        const t = freshTemp();
        emit(`${t} = ${node.left.value || node.left.right?.value || node.left.left?.value} ${node.op} ${node.right.value || node.right.left?.value}`);
        break;
      case 'Number':
      case 'Id':
        // Leaf nodes
        break;
    }
  }
  
  codegen(ast);
  return ir;
}

function Home() {
  const [code, setCode] = React.useState(`a = 5 + 3`);
  const [lang, setLang] = React.useState('python');
const [tokens, setTokens] = React.useState([]);
  const [ast, setAst] = React.useState(null);
  const [ir, setIr] = React.useState([]);
  const [optIr, setOptIr] = React.useState([]);
  const [targetCode, setTargetCode] = React.useState([]);
  const [semantics, setSemantics] = React.useState(null);
  const [result, setResult] = React.useState('');

  const runCode = async () => {
    console.log('INPUT CODE:', code);
    
    // Step 1: Lexer
    const lexerTokens = lexer(code);\n    console.log('TOKENS:', JSON.stringify(lexerTokens, null, 2));\n    console.log('Tokens:', lexerTokens);
    setTokens(lexerTokens);
    
    // Step 2: Parser -> AST
    try {
      const astTree = parser(lexerTokens);
      console.log('RAW PARSED AST:', JSON.stringify(astTree, null, 2));
      setAst(astTree);
      
      // Step 3: Semantic Analysis
      const semanticsResult = semanticAnalyzer(astTree);
      console.log('Semantics:', semanticsResult);
      setSemantics(semanticsResult);
      
      // Step 4: IR Generation
      const tempCounter: TempCounter = { count: 0 };
      const irCode = generateIR(astTree, tempCounter);
      console.log('Structured IR:', irCode);
      setIr(irCode);
      
      // Step 5: Optimization
      const optimized = optimizeIR(irCode);
      console.log('Optimized IR:', optimized);
      setOptIr(optimized);
      
      // Step 6: Target Code
      const target = generateTarget(optimized);
      console.log('Target:', target);
      setTargetCode(target);
      
      setIr(irCode);
    } catch (e) {
      console.error('Parse error:', e);
      setAst({type: 'error', message: e.message});
    }
    
    // Step 4: Execute (existing)
    const res = await fetch('/api/run', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code, language: lang}),
    });
    const data = await res.json();
    setResult(data.stdout || data.stderr || 'Error');
  };

  const renderTree = (node, key) => (
    <div key={key} className="ml-4 space-y-1 border-l border-gray-200 pl-4 py-1">
      <span className="font-mono text-sm">{node.type} {node.name || node.value || node.condition || node.message}</span>
      {node.children && node.children.map((child, i) => renderTree(child, i))}
    </div>
  );

  const renderTokens = (toks) => (
    <div className="space-y-1">
      {toks.map((tok, i) => (
        <div key={i} className="flex justify-between text-xs bg-gray-100 p-2 rounded font-mono">
          <span>{tok.type}</span>
          <span>{tok.value}</span>
        </div>
      ))}
    </div>
  );

  const renderIR = (code) => (
    <pre className="font-mono text-xs bg-gray-100 p-3 rounded overflow-auto max-h-48">
      {code.map((line, i) => (
        <div key={i}>{line}</div>
      )).join('\n')}
    </pre>
  );

  return (
    <div className="min-h-screen p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Code Pipeline Visualizer</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-4">Code Input</h2>
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="mb-4 p-2 border rounded">
            <option value="python">Python</option>
            <option value="c">C</option>
            <option value="cpp">C++</option>
          </select>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full h-64 p-4 border rounded font-mono text-sm"
            placeholder="Enter code..."
          />
          <button
            onClick={runCode}
            className="mt-4 bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600"
          >
            Run & Parse
          </button>
        </div>
        <div>
          <h2 className="text-xl font-semibold mb-4">Output</h2>
          <pre className="bg-gray-100 p-4 rounded text-sm mb-4 h-64 overflow-auto font-mono">{result}</pre>
          <div className="space-y-4">
            <div>
              <h4 className="font-semibold mb-2 text-sm">Tokens ({tokens.length})</h4>
              <div className="bg-white border rounded p-2 max-h-24 overflow-auto text-xs">
                {tokens.length ? renderTokens(tokens) : 'No tokens'}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-sm">AST</h4>
              <div className="bg-white border rounded p-2 max-h-32 overflow-auto">
                {ast ? renderTree(ast, 'root') : 'No AST'}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-sm">Semantic Analysis</h4>
              <div className="bg-white border rounded p-2 max-h-24 overflow-auto text-xs">
                {semantics ? (
                  <div>
                    <div>Errors: {semantics.errors.length ? semantics.errors.join(', ') : 'None'}</div>
                    <div>Global symbols: {semantics.symbolTable.map(([k]) => k).join(', ')}</div>
                  </div>
                ) : 'No semantics'}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-sm">Optimized IR</h4>
              <div className="bg-white border rounded p-2 max-h-24 overflow-auto">
                {optIr.length ? renderIR(optIr) : 'No opt IR'}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-sm">Target Assembly</h4>
              <div className="bg-white border rounded p-2 max-h-24 overflow-auto">
                {targetCode.length ? renderIR(targetCode) : 'No target'}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2 text-sm">IR (3-address code)</h4>
              <div className="bg-white border rounded p-2 max-h-24 overflow-auto">
                {ir.length ? renderIR(ir) : 'No IR'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
