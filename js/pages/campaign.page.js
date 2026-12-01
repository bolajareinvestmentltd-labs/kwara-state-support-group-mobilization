import { mountChrome, escapeHtml } from "../ui.js";

mountChrome("");

const form = document.getElementById("campaignRequestForm");
const status = document.getElementById("campaignStatus");
const storageKey = "sgm-campaign-preview-v1";
const params = new URLSearchParams(location.search);

function readRequest() {
  try { return JSON.parse(localStorage.getItem(storageKey) || "null"); }
  catch { return null; }
}

function setStatus(message, kind = "") {
  status.className = `campaign-status${kind ? ` is-${kind}` : ""}`;
  status.textContent = message;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form).entries());
  if (!/^https:\/\//i.test(data.videoUrl)) {
    setStatus("Please provide a secure HTTPS video link.", "error");
    return;
  }
  data.status = "preview-requested";
  data.priceNgn = null;
  data.paymentStatus = "not-configured";
  data.submittedAt = new Date().toISOString();
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    setStatus("Preview request saved in this browser only. It has not been sent to an administrator and no payment has been made.", "success");
    form.reset();
    renderDemoTools();
  } catch {
    setStatus("This browser could not save the preview. Check local storage settings and try again.", "error");
  }
});

function renderDemoTools() {
  if (params.get("demo") !== "1") return;
  const request = readRequest();
  const panel = document.createElement("aside");
  panel.className = "campaign-demo-tools";
  panel.setAttribute("aria-label", "Local-only campaign workflow simulation");
  panel.innerHTML = `
    <p class="campaign-label">LOCAL DEMO ONLY — NOT ADMIN-PROTECTED</p>
    <h2>Simulate the review and payment steps</h2>
    <p>These controls are visible only with <code>?demo=1</code>. They are not an administrator console, do not contact Paystack, and must never be used for real orders.</p>
    ${request ? `<p><strong>Saved preview:</strong> ${escapeHtml(request.title || "Untitled campaign")} · ${escapeHtml(request.status || "preview-requested")}</p>` : '<p>No preview request is saved in this browser yet.</p>'}
    <label class="campaign-field">Simulated admin quote (NGN)<input id="demoPrice" type="number" min="1" step="1" inputmode="numeric" placeholder="e.g. 25000" /></label>
    <button type="button" class="campaign-primary" id="simulateQuote">Save simulated quote</button>
    <button type="button" class="campaign-secondary" id="simulatePayment" ${request?.priceNgn ? "" : "disabled"}>Simulate Paystack success</button>
    <p id="demoStatus" class="campaign-status" role="status" aria-live="polite"></p>
  `;
  document.querySelector(".campaign-form-section .container").append(panel);
  const demoStatus = panel.querySelector("#demoStatus");
  panel.querySelector("#simulateQuote").addEventListener("click", () => {
    const price = Number(panel.querySelector("#demoPrice").value);
    if (!Number.isSafeInteger(price) || price < 1) {
      demoStatus.textContent = "Enter a whole-number demo amount in NGN.";
      return;
    }
    const current = readRequest();
    if (!current) {
      demoStatus.textContent = "Save a preview request first.";
      return;
    }
    current.priceNgn = price;
    current.status = "demo-quoted";
    current.paymentStatus = "pending-demo-payment";
    localStorage.setItem(storageKey, JSON.stringify(current));
    demoStatus.textContent = `Demo quote saved: NGN ${price.toLocaleString()}. No invoice was issued.`;
    renderDemoTools();
  });
  panel.querySelector("#simulatePayment").addEventListener("click", () => {
    const current = readRequest();
    if (!current?.priceNgn) {
      demoStatus.textContent = "Save a demo quote first.";
      return;
    }
    current.status = "demo-paid";
    current.paymentStatus = "simulated-only";
    current.simulatedPaidAt = new Date().toISOString();
    localStorage.setItem(storageKey, JSON.stringify(current));
    demoStatus.textContent = `SIMULATION ONLY: NGN ${Number(current.priceNgn).toLocaleString()} marked paid locally. No Paystack transaction occurred.`;
    renderDemoTools();
  });
}

renderDemoTools();
