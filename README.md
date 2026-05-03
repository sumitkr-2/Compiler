<h1 align="center">🚀 Mini Compiler Visualizer</h1>

<p align="center">
  A dynamic compiler simulation that generates <b>Parse Trees</b> and <b>Intermediate Code</b> from user input in real time.
</p>

---

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active-success?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/Compiler-Dynamic-orange?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/Visualization-Interactive-blue?style=for-the-badge"/>
</p>

---

## ✨ Features

✔️ Dynamic parsing of user input code
✔️ Real-time parse tree generation 🌳
✔️ Intermediate code (3-address code) generation ⚙️
✔️ Phase-by-phase compiler visualization
✔️ Clean and interactive UI
✔️ Fully dynamic pipeline (no hardcoded outputs)

---

## 🧠 Compiler Workflow

```mermaid id="flow123"
graph TD;
    A[User Input Code] --> B[Lexical Analysis]
    B --> C[Syntax Analysis]
    C --> D[Parse Tree Generation]
    D --> E[Intermediate Code Generation]
```

---

## 🖥️ Preview

<div align="center">

| Input Code   | Parse Tree   | Intermediate Code |
| ------------ | ------------ | ----------------- |
| User-defined | Dynamic Tree | Generated IR      |

</div>

---

## ⚙️ Tech Stack

* Frontend: HTML, CSS, JavaScript
* Backend: Node.js, Express
* Parsing Logic: Custom implementation
* Visualization: Dynamic DOM rendering

---

## 🚨 Problem & Solution

### ❌ Issue

The system previously generated the same parse tree and intermediate code (factorial) regardless of input.

### ✅ Fix

* Removed hardcoded logic
* Implemented a proper compiler pipeline:

  * Lexer → Parser → IR Generator
* Ensured outputs are dynamically generated from user input
* Reset state on every execution

---

## 🧪 Test Cases

| Input                  | Output                             |
| ---------------------- | ---------------------------------- |
| Fibonacci              | Correct structured parse tree      |
| a = b + c              | Arithmetic tree + IR               |
| Conditional statements | Proper control flow representation |

---

## 🎯 Usage

1. Enter code in the input field
2. Click **Run Compiler**
3. View:

   * Parse Tree 🌳
   * Intermediate Code ⚙️

---

## 💡 Highlights

* Designed with a focus on **clear visualization of compiler phases**
* Built using a combination of **custom implementation and AI-assisted development tools**
* Ensures **accurate, real-time transformation** from source code to intermediate representation

---

## 🚀 Future Enhancements

* AST graphical visualization
* Code optimization phase
* Assembly code generation
* Syntax highlighting editor

---

<p align="center">
  ⭐ If you found this useful, consider giving it a star!
</p>
