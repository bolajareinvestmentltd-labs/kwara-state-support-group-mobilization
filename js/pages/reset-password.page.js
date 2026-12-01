import { apiRequest } from "../api.js";
import { mountChrome } from "../ui.js";

mountChrome("");

const token = new URLSearchParams(location.search).get("token") || "";
const form = document.getElementById("resetForm");
const feedback = document.getElementById("resetFeedback");

if (!token) {
  form.hidden = true;
  feedback.innerHTML = '<div class="alert-box alert-error" role="alert">This password-reset link is missing or invalid. Request a new link.</div>';
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.replaceChildren();
  const password = document.getElementById("newPassword").value;
  const confirmation = document.getElementById("confirmPassword").value;
  if (password !== confirmation) {
    feedback.innerHTML = '<div class="alert-box alert-error" role="alert">The passwords do not match.</div>';
    return;
  }

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    await apiRequest("/api/auth/password/reset", {
      method: "POST",
      body: { token, password }
    });
    history.replaceState(null, "", location.pathname);
    form.hidden = true;
    feedback.innerHTML = '<div class="alert-box alert-success" role="status">Your password has been updated. All active sessions were signed out. <a class="text-link" href="login.html">Sign in</a>.</div>';
  } catch (error) {
    feedback.innerHTML = `<div class="alert-box alert-error" role="alert">${error.message}</div>`;
  } finally {
    submitButton.disabled = false;
  }
});
