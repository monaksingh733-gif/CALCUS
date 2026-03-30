const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const displayEl = document.querySelector(".display");
const voiceBtn = document.getElementById("voiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

let currentExpression = "";
let isListening = false;
let recognition = null;

// ─────────────────── Display Character Mapping ───────────────────
const displayToMath = { "÷": "/", "×": "*", "−": "-", "＋": "+" };

function toMathChar(ch) {
  return displayToMath[ch] || ch;
}

function toDisplayExpr(expr) {
  return expr.replace(/\//g, "÷").replace(/\*/g, "×").replace(/-/g, "−");
}

// ─────────────────── Safe Math Evaluation ───────────────────
function safeEvaluate(expr) {
  // Tokenize the expression
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    if (/\s/.test(expr[i])) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(expr[i])) {
      let num = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push({ type: "number", value: parseFloat(num) });
    } else if ("+-*/".includes(expr[i])) {
      tokens.push({ type: "operator", value: expr[i++] });
    } else if (expr[i] === "(") {
      tokens.push({ type: "lparen" });
      i++;
    } else if (expr[i] === ")") {
      tokens.push({ type: "rparen" });
      i++;
    } else {
      throw new Error("Invalid character");
    }
  }

  // Parse and evaluate using recursive descent
  let pos = 0;

  function parseExpression() {
    let left = parseTerm();
    while (
      pos < tokens.length &&
      (tokens[pos].value === "+" || tokens[pos].value === "-")
    ) {
      const op = tokens[pos++].value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    while (
      pos < tokens.length &&
      (tokens[pos].value === "*" || tokens[pos].value === "/")
    ) {
      const op = tokens[pos++].value;
      const right = parseFactor();
      if (op === "/" && right === 0) {
        throw new Error("Division by zero");
      }
      left = op === "*" ? left * right : left / right;
    }
    return left;
  }

  function parseFactor() {
    if (pos >= tokens.length) {
      throw new Error("Unexpected end of expression");
    }
    if (tokens[pos].type === "number") {
      return tokens[pos++].value;
    }
    if (tokens[pos].type === "lparen") {
      pos++;
      const result = parseExpression();
      if (pos >= tokens.length || tokens[pos].type !== "rparen") {
        throw new Error("Mismatched parentheses");
      }
      pos++;
      return result;
    }
    if (tokens[pos].value === "-") {
      pos++;
      return -parseFactor();
    }
    throw new Error("Unexpected token");
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error("Unexpected token after expression");
  }
  return result;
}

// ─────────────────── Calculate ───────────────────
let prevResult = "";

function calculate(expr) {
  if (!expr || expr.trim() === "") {
    resultDisplay.innerText = "";
    resultDisplay.classList.remove("error");
    displayEl.classList.remove("has-result");
    prevResult = "";
    return;
  }

  // Validate expression
  if (!/^[0-9+\-*/.%()\s]+$/.test(expr)) {
    showResult("Invalid characters", true);
    return;
  }

  // Check for division by zero pattern
  if (/\/\s*0(?![0-9.])/.test(expr)) {
    showResult("Cannot divide by zero", true);
    return;
  }

  try {
    const sanitized = expr.replace(/%/g, "/100");
    const result = safeEvaluate(sanitized);

    // Handle very large or small numbers
    if (!isFinite(result)) {
      showResult(result === Infinity ? "Infinity" : "Undefined", true);
      return;
    }

    // Format result
    const formatted = Number.isInteger(result)
      ? result.toString()
      : parseFloat(result.toPrecision(10)).toString();

    showResult(`= ${formatted}`, false);
  } catch (error) {
    showResult(error.message || "Error", true);
  }
}

function showResult(text, isError) {
  if (text === prevResult) return;
  prevResult = text;

  resultDisplay.style.animation = "none";
  resultDisplay.offsetHeight; // force reflow
  resultDisplay.style.animation = "";

  resultDisplay.innerText = text;
  if (isError) {
    resultDisplay.classList.add("error");
    displayEl.classList.remove("has-result");
  } else {
    resultDisplay.classList.remove("error");
    displayEl.classList.add("has-result");
  }
}

// ─────────────────── Voice → Math Parser ───────────────────
function parseVoiceToMath(text) {
  let parsed = text
    .toLowerCase()
    .replace(
      /\b(what is|what's|calculate|compute|solve|evaluate|the answer is|equals|equal to|result)\b/gi,
      ""
    )
    .replace(/divided by|divide by|divided into|over/gi, " / ")
    .replace(
      /multiplied by|multiplied with|times|into|multiply by|product of/gi,
      " * "
    )
    .replace(/subtracted from|minus|less|take away|subtract/gi, " - ")
    .replace(/added to|plus|add|and/gi, " + ")
    .replace(/percent|per cent|of a hundred|percent of/gi, "%")
    .replace(/power of|raised to|to the power of|to the/gi, " ^ ")
    .replace(/\bof\b/gi, " * ")
    .replace(/point|dot/gi, ".")
    // Compound numbers (tens + units)
    .replace(/\btwenty\s*one\b/gi, "21")
    .replace(/\btwenty\s*two\b/gi, "22")
    .replace(/\btwenty\s*three\b/gi, "23")
    .replace(/\btwenty\s*four\b/gi, "24")
    .replace(/\btwenty\s*five\b/gi, "25")
    .replace(/\btwenty\s*six\b/gi, "26")
    .replace(/\btwenty\s*seven\b/gi, "27")
    .replace(/\btwenty\s*eight\b/gi, "28")
    .replace(/\btwenty\s*nine\b/gi, "29")
    .replace(/\bthirty\s*one\b/gi, "31")
    .replace(/\bthirty\s*two\b/gi, "32")
    .replace(/\bthirty\s*three\b/gi, "33")
    .replace(/\bthirty\s*four\b/gi, "34")
    .replace(/\bthirty\s*five\b/gi, "35")
    .replace(/\bthirty\s*six\b/gi, "36")
    .replace(/\bthirty\s*seven\b/gi, "37")
    .replace(/\bthirty\s*eight\b/gi, "38")
    .replace(/\bthirty\s*nine\b/gi, "39")
    .replace(/\bforty\s*one\b/gi, "41")
    .replace(/\bforty\s*two\b/gi, "42")
    .replace(/\bforty\s*three\b/gi, "43")
    .replace(/\bforty\s*four\b/gi, "44")
    .replace(/\bforty\s*five\b/gi, "45")
    .replace(/\bforty\s*six\b/gi, "46")
    .replace(/\bforty\s*seven\b/gi, "47")
    .replace(/\bforty\s*eight\b/gi, "48")
    .replace(/\bforty\s*nine\b/gi, "49")
    .replace(/\bfifty\s*one\b/gi, "51")
    .replace(/\bfifty\s*two\b/gi, "52")
    .replace(/\bfifty\s*three\b/gi, "53")
    .replace(/\bfifty\s*four\b/gi, "54")
    .replace(/\bfifty\s*five\b/gi, "55")
    .replace(/\bfifty\s*six\b/gi, "56")
    .replace(/\bfifty\s*seven\b/gi, "57")
    .replace(/\bfifty\s*eight\b/gi, "58")
    .replace(/\bfifty\s*nine\b/gi, "59")
    .replace(/\bsixty\s*one\b/gi, "61")
    .replace(/\bsixty\s*two\b/gi, "62")
    .replace(/\bsixty\s*three\b/gi, "63")
    .replace(/\bsixty\s*four\b/gi, "64")
    .replace(/\bsixty\s*five\b/gi, "65")
    .replace(/\bsixty\s*six\b/gi, "66")
    .replace(/\bsixty\s*seven\b/gi, "67")
    .replace(/\bsixty\s*eight\b/gi, "68")
    .replace(/\bsixty\s*nine\b/gi, "69")
    .replace(/\bseventy\s*one\b/gi, "71")
    .replace(/\bseventy\s*two\b/gi, "72")
    .replace(/\bseventy\s*three\b/gi, "73")
    .replace(/\bseventy\s*four\b/gi, "74")
    .replace(/\bseventy\s*five\b/gi, "75")
    .replace(/\bseventy\s*six\b/gi, "76")
    .replace(/\bseventy\s*seven\b/gi, "77")
    .replace(/\bseventy\s*eight\b/gi, "78")
    .replace(/\bseventy\s*nine\b/gi, "79")
    .replace(/\beighty\s*one\b/gi, "81")
    .replace(/\beighty\s*two\b/gi, "82")
    .replace(/\beighty\s*three\b/gi, "83")
    .replace(/\beighty\s*four\b/gi, "84")
    .replace(/\beighty\s*five\b/gi, "85")
    .replace(/\beighty\s*six\b/gi, "86")
    .replace(/\beighty\s*seven\b/gi, "87")
    .replace(/\beighty\s*eight\b/gi, "88")
    .replace(/\beighty\s*nine\b/gi, "89")
    .replace(/\bninety\s*one\b/gi, "91")
    .replace(/\bninety\s*two\b/gi, "92")
    .replace(/\bninety\s*three\b/gi, "93")
    .replace(/\bninety\s*four\b/gi, "94")
    .replace(/\bninety\s*five\b/gi, "95")
    .replace(/\bninety\s*six\b/gi, "96")
    .replace(/\bninety\s*seven\b/gi, "97")
    .replace(/\bninety\s*eight\b/gi, "98")
    .replace(/\bninety\s*nine\b/gi, "99")
    // Tens
    .replace(/\btwenty\b/gi, "20")
    .replace(/\bthirty\b/gi, "30")
    .replace(/\bforty\b/gi, "40")
    .replace(/\bfifty\b/gi, "50")
    .replace(/\bsixty\b/gi, "60")
    .replace(/\bseventy\b/gi, "70")
    .replace(/\beighty\b/gi, "80")
    .replace(/\bninety\b/gi, "90")
    .replace(/\bhundred\b/gi, "00")
    .replace(/\bthousand\b/gi, "000")
    .replace(/\bzero\b/gi, "0")
    .replace(/\bone\b/gi, "1")
    .replace(/\btwo\b/gi, "2")
    .replace(/\bthree\b/gi, "3")
    .replace(/\bfour\b/gi, "4")
    .replace(/\bfive\b/gi, "5")
    .replace(/\bsix\b/gi, "6")
    .replace(/\bseven\b/gi, "7")
    .replace(/\beight\b/gi, "8")
    .replace(/\bnine\b/gi, "9")
    .replace(/\bten\b/gi, "10")
    .replace(/\s+/g, "")
    .replace(/[^0-9+\-*/.%^()]/g, "");
  return parsed;
}

// ─────────────────── Web Speech API Setup ───────────────────
function initSpeechRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceBtn.disabled = true;
    voiceBtn.innerHTML =
      '<span class="icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" x2="22" y1="2" y2="22"/></svg></span><span class="text">Not supported</span>';
    return null;
  }

  const rec = new SpeechRecognition();
  rec.lang = "en-US";
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 5;

  rec.onstart = () => {
    isListening = true;
    voiceBtn.classList.add("active");
    voiceBtn.innerHTML =
      '<div class="voice-ripple"></div><span class="icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="6" width="12" height="12" rx="2"/></svg></span><span class="text">Listening...</span>';
    voiceStatus.innerText = "Speak now...";
    voiceStatus.classList.add("visible");
  };

  rec.onresult = (event) => {
    let interimTranscript = "";
    let finalTranscript = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += transcript;
      } else {
        interimTranscript += transcript;
      }
    }

    if (interimTranscript) {
      voiceStatus.innerText = interimTranscript;
    }

    if (finalTranscript) {
      voiceStatus.innerText = "";
      voiceStatus.classList.remove("visible");

      const parsed = parseVoiceToMath(finalTranscript);
      currentExpression = parsed;
      expressionDisplay.innerText = toDisplayExpr(currentExpression);
      calculate(currentExpression);
      stopListening();
    }
  };

  rec.onerror = (event) => {
    console.log("Speech recognition error:", event.error);
    if (event.error === "no-speech") {
      voiceStatus.innerText = "No speech detected";
      setTimeout(() => {
        voiceStatus.classList.remove("visible");
        voiceStatus.innerText = "";
      }, 2000);
    } else if (event.error !== "aborted") {
      voiceStatus.innerText = "Voice error — try again";
      setTimeout(() => {
        voiceStatus.classList.remove("visible");
        voiceStatus.innerText = "";
      }, 2000);
    }
    stopListening();
  };

  rec.onend = () => {
    if (isListening) stopListening();
  };

  return rec;
}

function startListening() {
  if (!recognition) recognition = initSpeechRecognition();
  if (!recognition) return;
  try {
    recognition.start();
  } catch (e) {
    if (e.name === "InvalidStateError") {
      recognition.abort();
      setTimeout(() => recognition.start(), 100);
    }
  }
}

function stopListening() {
  isListening = false;
  voiceBtn.classList.remove("active");
  voiceBtn.innerHTML =
    '<div class="voice-ripple"></div><span class="icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg></span><span class="text">Speak Expression</span>';
  voiceStatus.classList.remove("visible");
  voiceStatus.innerText = "";

  if (recognition) {
    try {
      recognition.stop();
    } catch (e) {
      /* ignore */
    }
  }
}

// ─────────────────── Ripple Effect ───────────────────
function createRipple(e, btn) {
  const circle = document.createElement("span");
  circle.classList.add("ripple");
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  circle.style.width = circle.style.height = size + "px";
  circle.style.left =
    (e.clientX || rect.left + rect.width / 2) - rect.left - size / 2 + "px";
  circle.style.top =
    (e.clientY || rect.top + rect.height / 2) - rect.top - size / 2 + "px";
  btn.appendChild(circle);
  circle.addEventListener("animationend", () => circle.remove());
}

// ─────────────────── Button Handlers ───────────────────
document.querySelectorAll(".btn").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    createRipple(e, btn);

    // Get value from the span inside the button
    const span = btn.querySelector("span");
    let value = span ? span.innerText : btn.innerText;
    // Map display chars to math operators
    const mathVal = toMathChar(value);

    if (mathVal === "C") {
      currentExpression = "";
      resultDisplay.innerText = "";
      resultDisplay.classList.remove("error");
      displayEl.classList.remove("has-result");
    } else if (mathVal === "⌫") {
      currentExpression = currentExpression.slice(0, -1);
      calculate(currentExpression);
    } else if (mathVal === "=") {
      calculate(currentExpression);
    } else {
      // Limit input length to prevent overflow
      if (currentExpression.length < 50) {
        currentExpression += mathVal;
        calculate(currentExpression);
      }
    }

    expressionDisplay.innerText = toDisplayExpr(currentExpression);
    vibrate();
  });
});

voiceBtn.addEventListener("click", () => {
  if (isListening) {
    stopListening();
  } else {
    startListening();
  }
});

function vibrate() {
  if (navigator.vibrate) navigator.vibrate(20);
}

// ─────────────────── Keyboard Shortcuts ───────────────────
document.addEventListener("keydown", (e) => {
  const key = e.key;
  if (
    /^[0-9]$/.test(key) ||
    ["+", "-", "*", "/", "%", ".", "(", ")"].includes(key)
  ) {
    currentExpression += key;
    expressionDisplay.innerText = toDisplayExpr(currentExpression);
    calculate(currentExpression);
  } else if (key === "Enter" || key === "=") {
    e.preventDefault();
    calculate(currentExpression);
  } else if (key === "Backspace") {
    currentExpression = currentExpression.slice(0, -1);
    expressionDisplay.innerText = toDisplayExpr(currentExpression);
    calculate(currentExpression);
  } else if (key === "Escape") {
    currentExpression = "";
    expressionDisplay.innerText = "";
    resultDisplay.innerText = "";
    resultDisplay.classList.remove("error");
    displayEl.classList.remove("has-result");
  }
});
