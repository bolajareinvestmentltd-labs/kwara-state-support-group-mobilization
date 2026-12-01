import { apiRequest, uploadedAssetUrl } from "../api.js";
import { mountChrome, escapeHtml } from "../ui.js";

mountChrome("");

const params = new URLSearchParams(location.search);
const memberForm = document.getElementById("memberRegForm");
const leaderForm = document.getElementById("leaderRegForm");
const memberModeButton = document.getElementById("modeMemberBtn");
const leaderModeButton = document.getElementById("modeLeaderBtn");
const feedback = document.getElementById("feedbackBox");
const resultCard = document.getElementById("resultCard");
const groupSelect = document.getElementById("groupSelect");
const searchResults = document.getElementById("groupSearchResults");
const referralInput = document.getElementById("referralCodeInput");
const searchInput = document.getElementById("groupSearchInput");
const memberFilters = {
  district: document.getElementById("memberDistrictFilter"),
  lga: document.getElementById("memberLgaFilter"),
  ward: document.getElementById("memberWardFilter"),
  pollingUnit: document.getElementById("memberPollingUnitFilter"),
  category: document.getElementById("memberCategoryFilter")
};
let hierarchy = { authoritative: false, districts: [] };
let groups = [];
let currentStep = 1;
let logoPreviewUrl = "";

const leaderDistrict = document.getElementById("leaderDistrict");
const leaderLga = document.getElementById("leaderLga");
const leaderWard = document.getElementById("leaderWard");
const leaderPollingUnit = document.getElementById("leaderPollingUnit");
const logoInput = document.getElementById("leaderLogo");
const logoPreview = document.getElementById("leaderLogoPreview");
const memberPanels = [...memberForm.querySelectorAll(".wizard-panel")];

function getDistrictName(district) {
  return typeof district === "string" ? district : district.name;
}

function getLgas(districtName) {
  if (districtName) return hierarchy.districts.find((district) => getDistrictName(district) === districtName)?.lgas || [];
  return hierarchy.districts.flatMap((district) => district.lgas || []);
}

function getWards(districtName, lgaName) {
  const lgas = getLgas(districtName).filter((lga) => !lgaName || lga.name === lgaName);
  return lgas.flatMap((lga) => lga.wards || []);
}

function locationOption(value, label = value) {
  return `<option value="${escapeHtml(value || "")}">${escapeHtml(label || "Not specified")}</option>`;
}

function setOptions(select, options, placeholder, getValue = (item) => typeof item === "string" ? item : item.name) {
  select.innerHTML = locationOption("", placeholder) + options.map((item) => {
    const value = getValue(item);
    const label = typeof item === "string" ? item : item.name;
    return locationOption(value, label);
  }).join("");
  select.disabled = options.length === 0;
}

function fillDistrictOptions(select, placeholder) {
  setOptions(select, hierarchy.districts, placeholder, getDistrictName);
}

function fillLgaOptions(select, districtName, placeholder) {
  setOptions(select, getLgas(districtName), placeholder);
}

function fillWardOptions(select, districtName, lgaName, placeholder) {
  setOptions(select, getWards(districtName, lgaName), placeholder);
}

function fillPollingUnitOptions(select, districtName, lgaName, wardName, placeholder) {
  const ward = getWards(districtName, lgaName).find((item) =>
    (typeof item === "string" ? item : item.name) === wardName
  );
  const units = typeof ward === "object" ? ward.pollingUnits || [] : [];
  setOptions(select, units, placeholder, (unit) =>
    typeof unit === "string" ? unit : unit.code || unit.name
  );
  [...select.options].forEach((option, index) => {
    if (index && typeof units[index - 1] === "object") option.textContent = units[index - 1].name;
  });
}

function showStep(step) {
  currentStep = step;
  memberPanels.forEach((panel) => { panel.hidden = Number(panel.dataset.step) !== step; });
  document.querySelectorAll("[data-step-indicator]").forEach((indicator) => {
    const active = Number(indicator.dataset.stepIndicator) === step;
    indicator.classList.toggle("is-current", active);
    if (active) indicator.setAttribute("aria-current", "step");
    else indicator.removeAttribute("aria-current");
  });
}

function showAlert(type, message) {
  feedback.innerHTML = `<div class="alert-box ${type === "error" ? "alert-error" : "alert-success"}" role="${type === "error" ? "alert" : "status"}">${escapeHtml(message)}</div>`;
}

function setMode(mode) {
  const isLeader = mode === "leader";
  memberForm.hidden = isLeader;
  leaderForm.hidden = !isLeader;
  leaderModeButton.classList.toggle("is-active", isLeader);
  memberModeButton.classList.toggle("is-active", !isLeader);
  feedback.replaceChildren();
  resultCard.replaceChildren();
  showStep(1);
}

memberModeButton.addEventListener("click", () => setMode("member"));
leaderModeButton.addEventListener("click", () => setMode("leader"));
if (params.get("role") === "leader") setMode("leader");

function selectedFilters() {
  return Object.fromEntries(Object.entries(memberFilters).map(([key, select]) => [key, select.value]));
}

function matchesSelectedLocation(group) {
  const filters = selectedFilters();
  return (!filters.district || group.senatorialDistrict === filters.district) &&
    (!filters.lga || group.lga === filters.lga) &&
    (!filters.ward || group.ward === filters.ward) &&
    (!filters.pollingUnit || group.pollingUnit === filters.pollingUnit) &&
    (!filters.category || group.category === filters.category);
}

function groupLogo(group, className = "group-logo") {
  const source = uploadedAssetUrl(group.logoUrl);
  return `<img class="${className}" src="${escapeHtml(source || "/assets/app-icon.svg")}" alt="${escapeHtml(group.name)} logo"><span class="group-logo-fallback" hidden aria-hidden="true">SG</span>`;
}

function renderGroups() {
  const selectedId = groupSelect.value;
  const visibleGroups = groups.filter(matchesSelectedLocation);
  groupSelect.innerHTML = visibleGroups.length
    ? `<option value="">Select an approved group</option>${visibleGroups.map((group) => `
        <option value="${escapeHtml(group.id)}">${escapeHtml(group.name)} (${escapeHtml(group.lga)} — ${escapeHtml(group.ward)})</option>
      `).join("")}`
    : '<option value="">No approved groups match these filters</option>';
  if (visibleGroups.some((group) => group.id === selectedId)) groupSelect.value = selectedId;

  if (groupSelect.disabled) return;
  searchResults.innerHTML = visibleGroups.length
    ? visibleGroups.map((group) => `
        <button type="button" class="group-result-card${group.id === groupSelect.value ? " is-selected" : ""}" data-group-id="${escapeHtml(group.id)}">
          ${groupLogo(group)}
          <span><strong>${escapeHtml(group.name)}</strong><small>${escapeHtml(group.senatorialDistrict || "District not verified")} · ${escapeHtml(group.lga)} · ${escapeHtml(group.ward)}${group.pollingUnit ? ` · ${escapeHtml(group.pollingUnit)}` : ""}</small></span>
          <span class="role-tag">${escapeHtml(group.category || "General")}</span>
        </button>
      `).join("")
    : '<p class="muted-note">No approved groups match. Check your filters or try another search.</p>';
  searchResults.querySelectorAll("img.group-logo").forEach((image) => {
    image.addEventListener("error", () => {
      image.hidden = true;
      if (image.nextElementSibling) image.nextElementSibling.hidden = false;
    }, { once: true });
  });
}

async function loadGroups() {
  const query = new URLSearchParams();
  const search = searchInput.value.trim();
  if (search) query.set("q", search);
  const filters = selectedFilters();
  if (filters.district) query.set("senatorialDistrict", filters.district);
  if (filters.lga) query.set("lga", filters.lga);
  if (filters.ward) query.set("ward", filters.ward);
  if (filters.pollingUnit) query.set("pollingUnit", filters.pollingUnit);
  if (filters.category) query.set("category", filters.category);
  try {
    const result = await apiRequest(`/api/groups${query.size ? `?${query}` : ""}`);
    groups = result.groups || [];
    renderGroups();
    const code = referralInput.value.trim();
    if (code) applyReferral(code, false);
  } catch (error) {
    showAlert("error", `Could not load approved groups: ${error.message}`);
  }
}

function applyReferral(rawCode, reportInvalid = true) {
  const code = rawCode.trim().toUpperCase();
  const group = groups.find((candidate) => String(candidate.referralCode).toUpperCase() === code);
  if (!code) {
    [groupSelect, searchInput, ...Object.values(memberFilters)].forEach((control) => { control.disabled = false; });
    renderGroups();
    return null;
  }
  if (!group || String(group.status).toLowerCase() !== "active") {
    [groupSelect, searchInput, ...Object.values(memberFilters)].forEach((control) => { control.disabled = false; });
    renderGroups();
    if (reportInvalid) showAlert("error", "That referral code is invalid or its group is not approved.");
    return null;
  }

  const district = group.senatorialDistrict || "";
  memberFilters.district.value = district;
  fillLgaOptions(memberFilters.lga, district, "All LGAs");
  memberFilters.lga.value = group.lga || "";
  fillWardOptions(memberFilters.ward, district, group.lga, "All wards");
  memberFilters.ward.value = group.ward || "";
  fillPollingUnitOptions(memberFilters.pollingUnit, district, group.lga, group.ward, "All polling units");
  memberFilters.pollingUnit.value = group.pollingUnit || "";
  [groupSelect, searchInput, ...Object.values(memberFilters)].forEach((control) => { control.disabled = true; });
  renderGroups();
  groupSelect.value = group.id;
  searchResults.innerHTML = `<div class="group-result-card is-selected">${groupLogo(group)}<span><strong>${escapeHtml(group.name)}</strong><small>Referral group selected and locked.</small></span></div>`;
  return group;
}

function setupLocationFilters() {
  fillDistrictOptions(memberFilters.district, "All districts");
  fillDistrictOptions(leaderDistrict, "Select a district");
  fillLgaOptions(memberFilters.lga, "", "All LGAs");
  fillWardOptions(memberFilters.ward, "", "", "All wards");
  fillPollingUnitOptions(memberFilters.pollingUnit, "", "", "", "All polling units");

  memberFilters.district.addEventListener("change", () => {
    fillLgaOptions(memberFilters.lga, memberFilters.district.value, "All LGAs");
    fillWardOptions(memberFilters.ward, "", "", "All wards");
    fillPollingUnitOptions(memberFilters.pollingUnit, "", "", "", "All polling units");
    loadGroups();
  });
  memberFilters.lga.addEventListener("change", () => {
    fillWardOptions(memberFilters.ward, memberFilters.district.value, memberFilters.lga.value, "All wards");
    fillPollingUnitOptions(memberFilters.pollingUnit, "", "", "", "All polling units");
    loadGroups();
  });
  memberFilters.ward.addEventListener("change", () => {
    fillPollingUnitOptions(memberFilters.pollingUnit, memberFilters.district.value, memberFilters.lga.value, memberFilters.ward.value, "All polling units");
    loadGroups();
  });
  memberFilters.pollingUnit.addEventListener("change", loadGroups);
  memberFilters.category.addEventListener("change", loadGroups);

  leaderDistrict.addEventListener("change", () => {
    fillLgaOptions(leaderLga, leaderDistrict.value, "Select an LGA");
    fillWardOptions(leaderWard, "", "", "Select a ward");
    fillPollingUnitOptions(leaderPollingUnit, "", "", "", "Select a polling unit");
  });
  leaderLga.addEventListener("change", () => {
    fillWardOptions(leaderWard, leaderDistrict.value, leaderLga.value, "Select a ward");
    fillPollingUnitOptions(leaderPollingUnit, "", "", "", "Select a polling unit");
  });
  leaderWard.addEventListener("change", () => {
    fillPollingUnitOptions(leaderPollingUnit, leaderDistrict.value, leaderLga.value, leaderWard.value, "Select a polling unit");
  });
}

function updateVinStatus() {
  const normalized = document.getElementById("memberVin").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const valid = /^[A-Z0-9]{10,22}$/.test(normalized) && !/^(.)\1+$/.test(normalized) && !/(?:0123456789|1234567890)/.test(normalized);
  const vinStatus = document.getElementById("vinStatus");
  vinStatus.textContent = valid ? "Format looks valid. The server checks global VIN uniqueness when submitted." : "VIN is required. Enter the complete voter identification number.";
  vinStatus.className = `muted-note status-text ${valid ? "status-verified" : "status-pending"}`;
}

document.getElementById("memberVin").addEventListener("input", updateVinStatus);
searchInput.addEventListener("input", loadGroups);
referralInput.addEventListener("input", () => applyReferral(referralInput.value));
groupSelect.addEventListener("change", renderGroups);
searchResults.addEventListener("click", (event) => {
  const button = event.target.closest("[data-group-id]");
  if (!button || groupSelect.disabled) return;
  groupSelect.value = button.dataset.groupId;
  renderGroups();
});

memberForm.querySelectorAll("[data-next-step]").forEach((button) => {
  button.addEventListener("click", () => {
    if (currentStep === 1) {
      if (!memberForm.reportValidity()) return;
      const vin = document.getElementById("memberVin").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z0-9]{10,22}$/.test(vin) || /^(.)\1+$/.test(vin) || /(?:0123456789|1234567890)/.test(vin)) {
        showAlert("error", "Enter a valid VIN before continuing.");
        return;
      }
    }
    if (currentStep === 2) {
      const referredGroup = referralInput.value ? applyReferral(referralInput.value) : null;
      if (referralInput.value && !referredGroup) return;
      if (!groupSelect.value) {
        showAlert("error", "Choose an approved group before continuing.");
        return;
      }
    }
    feedback.replaceChildren();
    showStep(Number(button.dataset.nextStep));
  });
});
memberForm.querySelectorAll("[data-prev-step]").forEach((button) => {
  button.addEventListener("click", () => showStep(Number(button.dataset.prevStep)));
});

function renderMemberCard(member, group) {
  resultCard.innerHTML = `
    <article class="membership-card" id="membershipCard">
      <div class="membership-card-top">${groupLogo(group, "group-logo-card")}<span class="membership-status">${escapeHtml(member.verificationStatus || member.status || "Pending Audit")}</span></div>
      <p class="eyebrow">Office of the SA • Support Group Mobilization</p>
      <h2>${escapeHtml(member.fullName)}</h2><p class="membership-id">${escapeHtml(member.memberId)}</p>
      <p>${escapeHtml(group.name)}</p><p class="muted-note">${escapeHtml(member.senatorialDistrict || group.senatorialDistrict || "District pending")} · ${escapeHtml(member.lga || group.lga)} LGA · ${escapeHtml(member.ward || group.ward)} Ward</p>
      <p class="muted-note">Membership VIN is protected and not shown on this card.</p>
    </article>
    <div class="wizard-actions no-print"><button type="button" class="btn-outline-dark" id="printIdBtn">Print ID card</button><a class="btn-solid-orange" href="pages/member.html?memberId=${encodeURIComponent(member.memberId)}">Open Member Portal</a></div>`;
  document.getElementById("printIdBtn").addEventListener("click", () => window.print());
}

memberForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  resultCard.replaceChildren();
  if (currentStep !== 3 || !memberForm.reportValidity()) return;
  const group = groups.find((candidate) => candidate.id === groupSelect.value);
  if (!group) {
    showAlert("error", "Choose an approved group before submitting.");
    showStep(2);
    return;
  }
  if (!document.getElementById("privacyConsent").checked) {
    document.getElementById("privacyConsent").reportValidity();
    return;
  }
  const submit = memberForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const result = await apiRequest("/api/members/register", {
      method: "POST",
      body: {
        fullName: document.getElementById("memberName").value.trim(),
        phone: document.getElementById("memberPhone").value.trim(),
        vin: document.getElementById("memberVin").value,
        groupId: group.id,
        senatorialDistrict: group.senatorialDistrict,
        lga: group.lga,
        ward: group.ward,
        pollingUnit: group.pollingUnit,
        referralCodeUsed: referralInput.value.trim().toUpperCase() || "GROUP-SEARCH",
        honeypot: document.getElementById("honeypotInput").value
      }
    });
    showAlert("success", "Registration received. Your membership ID has been generated.");
    renderMemberCard(result.member, group);
    memberForm.hidden = true;
  } catch (error) {
    showAlert("error", error.message);
  } finally {
    submit.disabled = false;
  }
});

logoInput.addEventListener("change", () => {
  const file = logoInput.files?.[0];
  if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
  logoPreviewUrl = "";
  logoPreview.hidden = true;
  if (!file) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
    logoInput.value = "";
    showAlert("error", "Select a PNG, JPEG, or WebP logo no larger than 2 MB.");
    return;
  }
  logoPreviewUrl = URL.createObjectURL(file);
  logoPreview.src = logoPreviewUrl;
  logoPreview.hidden = false;
});

leaderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  resultCard.replaceChildren();
  if (!leaderForm.reportValidity()) return;
  if (logoInput.files?.[0] && (logoInput.files[0].size > 2 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(logoInput.files[0].type))) {
    showAlert("error", "Select a PNG, JPEG, or WebP logo no larger than 2 MB.");
    return;
  }
  const submit = leaderForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  const data = new FormData();
  data.set("leaderName", document.getElementById("leaderName").value.trim());
  data.set("phone", document.getElementById("leaderPhone").value.trim());
  data.set("email", document.getElementById("leaderEmail").value.trim());
  data.set("vin", document.getElementById("leaderVin").value);
  data.set("password", document.getElementById("leaderPassword").value);
  data.set("groupName", document.getElementById("leaderGroupName").value.trim());
  data.set("category", document.getElementById("leaderCategory").value);
  data.set("senatorialDistrict", leaderDistrict.value);
  data.set("lga", leaderLga.value);
  data.set("ward", leaderWard.value);
  data.set("pollingUnit", leaderPollingUnit.value);
  data.set("honeypot", document.getElementById("leaderHoneypot")?.value || "");
  if (logoInput.files?.[0]) data.set("logo", logoInput.files[0]);

  try {
    const result = await apiRequest("/api/groups/onboard", { method: "POST", body: data });
    const group = result.group;
    const inviteUrl = result.referralLink || new URL(`register.html?ref=${encodeURIComponent(group.referralCode)}`, location.href).href;
    showAlert("success", "Application received. Sign-in is available after administrator approval.");
    resultCard.innerHTML = `
      <article class="clean-card"><span class="role-tag">Application received · Pending Approval</span>
        <h3>${escapeHtml(group.name)}</h3><p><strong>Referral code:</strong> ${escapeHtml(group.referralCode)}</p>
        <p class="muted-note">Referral registration will be enabled once the group is approved.</p>
        <p class="muted-note" style="word-break:break-all;">${escapeHtml(inviteUrl)}</p>
        <a href="login.html" class="btn-outline-dark">Go to secure sign in</a>
      </article>`;
    leaderForm.reset();
    logoPreview.hidden = true;
  } catch (error) {
    showAlert("error", error.message);
  } finally {
    submit.disabled = false;
  }
});

try {
  const response = await apiRequest("/api/hierarchy");
  hierarchy = response.hierarchy || response;
  setupLocationFilters();
  if (!hierarchy.authoritative) {
    showAlert("error", "Location options are demo-only until the official district, ward, and polling-unit dataset is supplied and imported.");
  }
  await loadGroups();

  const referral = params.get("ref") || "";
  if (referral) {
    referralInput.value = referral;
    applyReferral(referral);
    showStep(2);
  } else if (params.get("flow")) {
    showStep(2);
  }
} catch (error) {
  showAlert("error", `Registration service is unavailable: ${error.message}. Start the backend and reload this page.`);
  memberForm.querySelectorAll("button, input, select").forEach((control) => { control.disabled = true; });
  leaderForm.querySelectorAll("button, input, select").forEach((control) => { control.disabled = true; });
}
