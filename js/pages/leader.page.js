import { apiRequest, downloadCsv, uploadedAssetUrl } from "../api.js";
import { mountChrome, escapeHtml } from "../ui.js";

mountChrome("../");

const feedback = document.getElementById("leaderFeedback");
const rosterEl = document.getElementById("groupRoster");
const countEl = document.getElementById("groupMemberCount");
const addForm = document.getElementById("manualAddForm");
let dashboard;

function showError(message) {
  feedback.innerHTML = `<div class="alert-box alert-error" role="alert">${escapeHtml(message)} <a class="text-link" href="../login.html">Sign in</a></div>`;
}

function renderRoster(members = []) {
  countEl.textContent = String(members.length);
  rosterEl.innerHTML = members.length ? members.map((member) => `
    <article class="clean-card">
      <strong>${escapeHtml(member.fullName)}</strong> <span class="muted-note">(${escapeHtml(member.memberId)})</span>
      <p class="muted-note">${escapeHtml(member.phone || "")} · ${escapeHtml(member.lga || dashboard.group.lga)} · ${escapeHtml(member.ward || dashboard.group.ward)}</p>
    </article>`).join("") : '<p class="muted-note">No members registered in this group yet.</p>';
}

function downloadRosterCsv() {
  const rows = dashboard.members || [];
  const columns = ["Member ID", "Full Name", "Phone", "LGA", "Ward", "Polling Unit", "Verification"];
  const csv = [
    columns.join(","),
    ...rows.map((member) => [
      member.memberId, member.fullName, member.phone, member.lga || dashboard.group.lga,
      member.ward || dashboard.group.ward, member.pollingUnit, member.verificationStatus || member.status
    ].map((value) => `"${String(value || "").replace(/"/g, '""')}"`).join(","))
  ].join("\r\n");
  const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = `${dashboard.group.referralCode}-members.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

async function initialize() {
  try {
    const auth = await apiRequest("/api/auth/me");
    if (!auth.user || auth.user.role !== "leader") {
      location.replace("../login.html?next=pages/leader.html");
      return;
    }

    const response = await apiRequest("/api/leader/dashboard");
    dashboard = response.dashboard || response;
    const { group } = dashboard;
    if (!group) throw new Error("The authenticated account does not have an active group.");

    document.getElementById("leaderGroupTitle").textContent = group.name;
    document.getElementById("leaderMeta").textContent =
      `${group.senatorialDistrict || "District pending"} · ${group.lga} LGA · ${group.ward} Ward · Leader: ${group.leaderName || auth.user.displayName || auth.user.username}`;
    if (group.logoUrl) {
      const logo = document.getElementById("leaderGroupLogo");
      logo.src = uploadedAssetUrl(group.logoUrl);
      logo.addEventListener("error", () => { logo.src = "../assets/app-icon.svg"; }, { once: true });
    }
    const inviteUrl = dashboard.referralLink || new URL(`../register.html?ref=${encodeURIComponent(group.referralCode)}`, location.href).href;
    document.getElementById("refCodeDisplay").textContent = group.referralCode;
    document.getElementById("refLinkDisplay").textContent = inviteUrl;
    document.getElementById("waShareLink").href = `https://wa.me/?text=${encodeURIComponent(
      `Join ${group.name} (${group.lga} LGA). Register with referral code ${group.referralCode}: ${inviteUrl}`
    )}`;
    document.getElementById("copyRefBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(inviteUrl);
        feedback.innerHTML = '<div class="alert-box alert-success" role="status">Referral link copied.</div>';
      } catch (error) {
        showError(`Could not copy the referral link: ${error.message}`);
      }
    });

    renderRoster(dashboard.members || []);
    document.getElementById("exportGroupCsvBtn").addEventListener("click", downloadRosterCsv);
    if (String(group.status).toLowerCase() !== "active") {
      feedback.innerHTML = `<div class="alert-box alert-error">This group is ${escapeHtml(group.status)}. Member additions are unavailable until an administrator activates it.</div>`;
      addForm.hidden = true;
      document.getElementById("copyRefBtn").disabled = true;
      document.getElementById("waShareLink").removeAttribute("href");
    }
  } catch (error) {
    showError(error.message);
    addForm.hidden = true;
  }
}

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = addForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  feedback.replaceChildren();
  try {
    const response = await apiRequest("/api/leader/members", {
      method: "POST",
      body: {
        fullName: document.getElementById("mFullName").value.trim(),
        phone: document.getElementById("mPhone").value.trim(),
        vin: document.getElementById("mVin").value,
        honeypot: document.getElementById("leaderHoneypot").value
      }
    });
    const member = response.member;
    feedback.innerHTML = `<div class="alert-box alert-success" role="status">Added ${escapeHtml(member.fullName)} (${escapeHtml(member.memberId)}).</div>`;
    addForm.reset();
    const refreshed = await apiRequest("/api/leader/dashboard");
    dashboard = refreshed.dashboard || refreshed;
    renderRoster(dashboard.members || []);
  } catch (error) {
    showError(error.message);
  } finally {
    submit.disabled = false;
  }
});

document.getElementById("leaderLogoutBtn")?.addEventListener("click", async () => {
  try {
    await apiRequest("/api/auth/logout", { method: "POST", body: {} });
  } finally {
    location.replace("../login.html");
  }
});

initialize();
