import { apiRequest } from "../api.js";
import { mountChrome } from "../ui.js";

mountChrome("");

const form = document.getElementById("forgotForm");
const feedback = document.getElementById("forgotFeedback");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.replaceChildren();
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const result = await apiRequest("/api/auth/password/forgot", {
      method: "POST",
      body: { email: document.getElementById("recoveryEmail").value.trim() }
    });
    feedback.innerHTML = `<div class="alert-box alert-success" role="status">${result.message}</div>`;
  } catch (error) {
    feedback.innerHTML = `<div class="alert-box alert-error" role="alert">${error.message}</div>`;
  } finally {
    submitButton.disabled = false;
  }
});
