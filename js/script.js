const STORAGE_KEY = "spiderBudgetTransactions";
const CATEGORY_KEY = "spiderBudgetCategories";
const LIMIT_KEY = "spiderBudgetLimit";
const THEME_KEY = "spiderBudgetTheme";

const defaultCategories = ["Food", "Transport", "Fun"];
const colorPalette = ["#d90429", "#0057b8", "#f7c948", "#2fb344", "#8b5cf6", "#f97316", "#14b8a6"];

const form = document.querySelector("#transactionForm");
const itemNameInput = document.querySelector("#itemName");
const amountInput = document.querySelector("#amount");
const categorySelect = document.querySelector("#category");
const customCategoryInput = document.querySelector("#customCategory");
const addCategoryButton = document.querySelector("#addCategoryButton");
const spendingLimitInput = document.querySelector("#spendingLimit");
const errorMessage = document.querySelector("#errorMessage");
const totalBalance = document.querySelector("#totalBalance");
const limitMessage = document.querySelector("#limitMessage");
const balancePanel = document.querySelector(".balance-panel");
const transactionList = document.querySelector("#transactionList");
const transactionCount = document.querySelector("#transactionCount");
const sortSelect = document.querySelector("#sortSelect");
const canvas = document.querySelector("#categoryChart");
const legend = document.querySelector("#chartLegend");
const themeToggle = document.querySelector("#themeToggle");
const chart = canvas.getContext("2d");

let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let categories = JSON.parse(localStorage.getItem(CATEGORY_KEY)) || defaultCategories;
let spendingLimit = Number(localStorage.getItem(LIMIT_KEY)) || 0;
let activeTheme = localStorage.getItem(THEME_KEY) || "light";

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  localStorage.setItem(CATEGORY_KEY, JSON.stringify(categories));
  localStorage.setItem(LIMIT_KEY, String(spendingLimit));
  localStorage.setItem(THEME_KEY, activeTheme);
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  })[character]);
}

function getCategoryColor(category) {
  const index = categories.indexOf(category);
  return colorPalette[index % colorPalette.length];
}

function renderCategories() {
  categorySelect.innerHTML = categories
    .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
    .join("");
}

function getSortedTransactions() {
  const sortBy = sortSelect.value;
  const list = [...transactions];

  if (sortBy === "amount") {
    return list.sort((a, b) => b.amount - a.amount);
  }

  if (sortBy === "category") {
    return list.sort((a, b) => a.category.localeCompare(b.category));
  }

  return list.sort((a, b) => b.createdAt - a.createdAt);
}

function renderTransactions() {
  const sortedTransactions = getSortedTransactions();
  transactionCount.textContent = transactions.length === 1
    ? "1 item tracked."
    : `${transactions.length} items tracked.`;

  if (transactions.length === 0) {
    transactionCount.textContent = "No items yet.";
    transactionList.innerHTML = `<div class="empty-state">Your transaction history will appear here.</div>`;
    return;
  }

  transactionList.innerHTML = sortedTransactions.map((transaction) => `
    <article class="transaction-item" style="--category-color: ${getCategoryColor(transaction.category)}">
      <div>
        <p class="transaction-name">${escapeHtml(transaction.name)}</p>
        <div class="transaction-meta">
          <span class="amount">${formatMoney(transaction.amount)}</span>
          <span class="category-pill">${escapeHtml(transaction.category)}</span>
        </div>
      </div>
      <button class="delete-button" type="button" data-id="${transaction.id}">Delete</button>
    </article>
  `).join("");
}

function drawEmptyChart() {
  chart.clearRect(0, 0, canvas.width, canvas.height);
  chart.beginPath();
  chart.arc(140, 140, 94, 0, Math.PI * 2);
  chart.fillStyle = getComputedStyle(document.body).getPropertyValue("--line").trim();
  chart.fill();
  chart.fillStyle = getComputedStyle(document.body).getPropertyValue("--muted").trim();
  chart.font = "700 15px Inter, Arial";
  chart.textAlign = "center";
  chart.fillText("No spending yet", 140, 145);
  legend.innerHTML = "";
}

function renderChart() {
  const totals = categories
    .map((category) => ({
      category,
      total: transactions
        .filter((transaction) => transaction.category === category)
        .reduce((sum, transaction) => sum + transaction.amount, 0)
    }))
    .filter((item) => item.total > 0);

  const chartTotal = totals.reduce((sum, item) => sum + item.total, 0);

  if (chartTotal === 0) {
    drawEmptyChart();
    return;
  }

  chart.clearRect(0, 0, canvas.width, canvas.height);
  let startAngle = -Math.PI / 2;

  totals.forEach((item) => {
    const sliceAngle = (item.total / chartTotal) * Math.PI * 2;
    chart.beginPath();
    chart.moveTo(140, 140);
    chart.arc(140, 140, 112, startAngle, startAngle + sliceAngle);
    chart.closePath();
    chart.fillStyle = getCategoryColor(item.category);
    chart.fill();
    startAngle += sliceAngle;
  });

  chart.beginPath();
  chart.arc(140, 140, 48, 0, Math.PI * 2);
  chart.fillStyle = getComputedStyle(document.body).getPropertyValue("--panel").trim();
  chart.fill();

  legend.innerHTML = totals.map((item) => `
    <span class="legend-item">
      <span class="legend-dot" style="background: ${getCategoryColor(item.category)}"></span>
      ${item.category} ${formatMoney(item.total)}
    </span>
  `).join("");
}

function renderTotal() {
  const total = transactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  totalBalance.textContent = formatMoney(total);

  if (spendingLimit > 0 && total > spendingLimit) {
    balancePanel.classList.add("over-limit");
    limitMessage.textContent = `Alert: spending is over your ${formatMoney(spendingLimit)} limit.`;
  } else if (spendingLimit > 0) {
    balancePanel.classList.remove("over-limit");
    limitMessage.textContent = `Limit set at ${formatMoney(spendingLimit)}.`;
  } else {
    balancePanel.classList.remove("over-limit");
    limitMessage.textContent = "Set a spending limit to activate alerts.";
  }
}

function renderTheme() {
  document.body.classList.toggle("dark", activeTheme === "dark");
  themeToggle.textContent = activeTheme === "dark" ? "D" : "L";
  themeToggle.setAttribute("aria-label", `Switch to ${activeTheme === "dark" ? "light" : "dark"} mode`);
}

function renderApp() {
  renderTheme();
  renderCategories();
  renderTransactions();
  renderTotal();
  renderChart();
  spendingLimitInput.value = spendingLimit > 0 ? spendingLimit : "";
}

function showError(message) {
  errorMessage.textContent = message;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = itemNameInput.value.trim();
  const amount = Number(amountInput.value);
  const category = categorySelect.value;

  if (!name || !Number.isFinite(amount) || amount <= 0 || !category) {
    showError("Please fill in item name, amount, and category.");
    return;
  }

  transactions.push({
    id: crypto.randomUUID(),
    name,
    amount,
    category,
    createdAt: Date.now()
  });

  form.reset();
  spendingLimitInput.value = spendingLimit > 0 ? spendingLimit : "";
  showError("");
  saveData();
  renderApp();
});

transactionList.addEventListener("click", (event) => {
  if (!event.target.matches(".delete-button")) {
    return;
  }

  transactions = transactions.filter((transaction) => transaction.id !== event.target.dataset.id);
  saveData();
  renderApp();
});

addCategoryButton.addEventListener("click", () => {
  const category = customCategoryInput.value.trim();

  if (!category) {
    showError("Type a category name before adding it.");
    return;
  }

  if (categories.some((item) => item.toLowerCase() === category.toLowerCase())) {
    showError("That category already exists.");
    return;
  }

  categories.push(category);
  customCategoryInput.value = "";
  showError("");
  saveData();
  renderApp();
  categorySelect.value = category;
});

spendingLimitInput.addEventListener("input", () => {
  spendingLimit = Number(spendingLimitInput.value) || 0;
  saveData();
  renderTotal();
});

sortSelect.addEventListener("change", renderTransactions);

themeToggle.addEventListener("click", () => {
  activeTheme = activeTheme === "dark" ? "light" : "dark";
  saveData();
  renderApp();
});

renderApp();
