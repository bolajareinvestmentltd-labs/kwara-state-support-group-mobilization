import { getCurrentUser, login } from "../api.js";
import { mountChrome, escapeHtml } from "../ui.js";

mountChrome("");

const form = document.getElementById("loginForm");
const feedback = document.getElementById("loginFeedback");

function dashboardPath(role) {
  if (role === "admin" || role === "super_admin") return "pages/admin.html";
  if (role === "leader") return "pages/leader.html";
  return "";
}

try {
  const user = await getCurrentUser();
  const destination = user && dashboardPath(user.role);
  if (destination) window.location.replace(destination);
} catch (error) {
  feedback.innerHTML = `<div class="alert-box alert-error" role="alert">${escapeHtml(error.message)} Ensure the backend is running.</div>`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  feedback.replaceChildren();
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Signing in…";

  try {
    const result = await login(
      document.getElementById("loginUsername").value.trim(),
      document.getElementById("loginPassword").value,
      document.getElementById("rememberMe").checked
    );
    const destination = dashboardPath(result.user?.role);
    if (!destination) throw new Error("This account does not have dashboard access.");
    window.location.assign(destination);
  } catch (error) {
    feedback.innerHTML = `<div class="alert-box alert-error" role="alert">${escapeHtml(error.message)}</div>`;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Sign in securely";
  }
});
