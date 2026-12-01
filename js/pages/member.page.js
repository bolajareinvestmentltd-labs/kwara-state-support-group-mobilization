import { apiRequest, uploadedAssetUrl } from "../api.js";
import { escapeHtml, mountChrome } from "../ui.js";

mountChrome("../");

const lookupInput = document.getElementById("lookupQuery");
const phoneLast4Input = document.getElementById("lookupPhoneLast4");
const result = document.getElementById("lookupResult");
const updates = document.getElementById("memberUpdates");

function renderMember(member) {
  if (!member) {
    result.innerHTML = '<div class="alert-box alert-error" role="status">No membership record found. Check the ID and try again.</div>';
    return;
  }
  const logo = member.groupLogoUrl
    ? `<img class="group-logo-card" src="${escapeHtml(uploadedAssetUrl(member.groupLogoUrl))}" alt="${escapeHtml(member.groupName)} logo" />`
    : '<img class="group-logo-card" src="../assets/app-icon.svg" alt="Support Group APP emblem" />';
  result.innerHTML = `
    <article class="membership-card" id="membershipCard">
      <div class="membership-card-top">${logo}<span class="membership-status">${escapeHtml(member.verificationStatus || "Pending Audit")}</span></div>
      <p class="eyebrow">Office of the SA • Support Group Mobilization</p>
      <h2>${escapeHtml(member.fullName)}</h2>
      <p class="membership-id">${escapeHtml(member.memberId)}</p>
      <p>${escapeHtml(member.groupName)}</p>
      <p class="muted-note">${escapeHtml(member.senatorialDistrict || "District pending")} · ${escapeHtml(member.lga)} LGA · ${escapeHtml(member.ward)} Ward${member.pollingUnit ? ` · ${escapeHtml(member.pollingUnit)}` : ""}</p>
      <p class="muted-note">Your VIN and phone number are not displayed.</p>
    </article>
    <div class="wizard-actions no-print"><button type="button" class="btn-outline-dark" id="printMemberCard">Print ID card</button></div>`;
  const groupLogo = result.querySelector(".group-logo-card");
  groupLogo?.addEventListener("error", () => {
    groupLogo.src = "../assets/app-icon.svg";
  }, { once: true });
  document.getElementById("printMemberCard").addEventListener("click", () => window.print());
}

async function lookupMember() {
  const memberId = lookupInput.value.trim().toUpperCase();
  const phoneLast4 = phoneLast4Input.value.replace(/\D/g, "");
  if (!memberId || phoneLast4.length !== 4) {
    result.innerHTML = '<div class="alert-box alert-error" role="alert">Enter your membership ID and the last four digits of your registered phone.</div>';
    return;
  }
  const button = document.getElementById("lookupBtn");
  button.disabled = true;
  try {
    const response = await apiRequest(`/api/members/lookup?memberId=${encodeURIComponent(memberId)}&phoneLast4=${encodeURIComponent(phoneLast4)}`);
    renderMember(response.member || null);
  } catch (error) {
    result.innerHTML = `<div class="alert-box alert-error" role="alert">${escapeHtml(error.message)}</div>`;
  } finally {
    button.disabled = false;
  }
}

document.getElementById("lookupBtn").addEventListener("click", lookupMember);
lookupInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") lookupMember();
});

const memberIdParam = new URLSearchParams(location.search).get("memberId");
if (memberIdParam) {
  lookupInput.value = memberIdParam;
  phoneLast4Input.focus();
}

async function loadUpdates() {
  try {
    const response = await apiRequest("/api/adverts");
    const activeUpdates = (response.adverts || []).filter((advert) => advert.active);
    updates.innerHTML = activeUpdates.length ? activeUpdates.map((advert) => `
      <article class="clean-card">
        <span class="role-tag">Official Update</span>
        <h3>${escapeHtml(advert.title)}</h3>
        <p class="muted-note">${escapeHtml(advert.caption)}</p>
      </article>`).join("") : '<p class="muted-note">There are no current updates.</p>';
  } catch (error) {
    updates.innerHTML = `<p class="alert-box alert-error">${escapeHtml(error.message)}</p>`;
  }
}

loadUpdates();
