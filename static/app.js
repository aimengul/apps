const display = document.querySelector("#display");
const expression = document.querySelector("#expression");
const status = document.querySelector("#status");
const keypad = document.querySelector("#keypad");
const operatorSymbols = { "+": "+", "-": "−", "*": "×", "/": "÷" };

let currentValue = "0";
let firstOperand = null;
let pendingOperator = null;
let waitingForOperand = false;
let requestInFlight = false;

function render() {
  display.value = currentValue;
  display.textContent = currentValue;
  expression.textContent = pendingOperator && firstOperand !== null
    ? `${formatNumber(firstOperand)} ${operatorSymbols[pendingOperator]}`
    : "\u00a0";
  keypad.querySelectorAll("[data-operator]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.operator === pendingOperator));
  });
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 12 }).format(value);
}

function setStatus(message, state = "ready") {
  status.textContent = message;
  status.dataset.state = state;
}

function enterDigit(digit) {
  if (waitingForOperand) {
    currentValue = digit;
    waitingForOperand = false;
  } else if (currentValue === "0") {
    currentValue = digit;
  } else if (currentValue.replace(/\D/g, "").length < 16) {
    currentValue += digit;
  }
  setStatus("READY");
  render();
}

function enterDecimal() {
  if (waitingForOperand) {
    currentValue = "0.";
    waitingForOperand = false;
  } else if (!currentValue.includes(".")) {
    currentValue += ".";
  }
  setStatus("READY");
  render();
}

async function calculate(a, operator, b) {
  requestInFlight = true;
  keypad.querySelectorAll("button").forEach((button) => { button.disabled = true; });
  setStatus("CALCULATING");
  try {
    const response = await fetch("/api/calc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ a, operator, b }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || "Calculation failed");
    }
    currentValue = String(data.result);
    firstOperand = null;
    pendingOperator = null;
    waitingForOperand = true;
    setStatus("DONE");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    requestInFlight = false;
    keypad.querySelectorAll("button").forEach((button) => { button.disabled = false; });
    render();
  }
}

async function chooseOperator(nextOperator) {
  const inputValue = Number(currentValue);
  if (pendingOperator && !waitingForOperand && firstOperand !== null) {
    const left = firstOperand;
    await calculate(left, pendingOperator, inputValue);
    if (status.dataset.state === "error") return;
    firstOperand = Number(currentValue);
  } else {
    firstOperand = inputValue;
  }
  pendingOperator = nextOperator;
  waitingForOperand = true;
  setStatus("READY");
  render();
}

async function equals() {
  if (pendingOperator === null || firstOperand === null) return;
  const left = firstOperand;
  const operator = pendingOperator;
  const right = Number(currentValue);
  await calculate(left, operator, right);
}

function clear() {
  currentValue = "0";
  firstOperand = null;
  pendingOperator = null;
  waitingForOperand = false;
  setStatus("READY");
  render();
}

async function handleKey(key) {
  if (requestInFlight) return;
  if (/^\d$/.test(key)) return enterDigit(key);
  if (key === ".") return enterDecimal();
  if (key === "Escape" || key === "Delete") return clear();
  if (["+", "-", "*", "/"].includes(key)) return chooseOperator(key);
  if (key === "Enter" || key === "=") return equals();
  if (key === "%") {
    currentValue = String(Number(currentValue) / 100);
    setStatus("READY");
    render();
  }
}

keypad.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || requestInFlight) return;
  if (button.dataset.digit !== undefined) return handleKey(button.dataset.digit);
  if (button.dataset.operator) return handleKey(button.dataset.operator);
  if (button.dataset.action === "clear") return clear();
  if (button.dataset.action === "decimal") return enterDecimal();
  if (button.dataset.action === "equals") return equals();
  if (button.dataset.action === "sign") {
    currentValue = String(Number(currentValue) * -1);
    setStatus("READY");
    render();
  }
  if (button.dataset.action === "percent") return handleKey("%");
});

document.querySelector(".clear-button").addEventListener("click", clear);
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (/^\d$/.test(event.key) || [".", "+", "-", "*", "/", "Enter", "=", "%", "Escape", "Delete"].includes(event.key)) {
    event.preventDefault();
    handleKey(event.key);
  }
});

render();