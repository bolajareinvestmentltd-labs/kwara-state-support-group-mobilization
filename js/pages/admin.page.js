import { apiRequest, downloadCsv } from "../api.js";
import { escapeHtml, mountChrome } from "../ui.js";

mountChrome("../");

const identity = document.getElementById("adminIdentity");
const membersTable = document.getElementById("adminMembersList");
const groupAdminList = document.getElementById("groupAdminList");
const adAdminList = document.getElementById("adAdminList");
const lgaBreakdown = document.getElementById("lgaBreakdown");
const searchInput = document.getElementById("adminSearchInput");
const districtFilter = document.getElementById("filterDistrict");
const lgaFilter = document.getElementById("filterLga");
const wardFilter = document.getElementById("filterWard");
const pollingUnitFilter = document.getElementById("filterPollingUnit");
const groupFilter = document.getElementById("filterGroup");
let overview = { groups: [] };
let hierarchy = { authoritative: false, districts: [] };
let adverts = [];
let memberPageData = { members: [], page: 1, pageSize: 100, total: 0, totalPages: 0 };
let memberPage = 1;
let memberRequestId = 0;
let searchTimer;

function districtName(district) {
  return typeof district === "string" ? district : district.name;
}

function options(select, items, placeholder, valueOf = (item) => typeof item === "string" ? item : item.name) {
  select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>${items.map((item) => {
    const value = valueOf(item);
    const label = typeof item === "string" ? item : item.name;
    return `<option value="${escapeHtml(value || "")}">${escapeHtml(label || "")}</option>`;
  }).join("")}`;
  select.disabled = items.length === 0;
}

function selectedFilters() {
  return {
    district: districtFilter.value,
    lga: lgaFilter.value,
    ward: wardFilter.value,
    pollingUnit: pollingUnitFilter.value,
    groupId: groupFilter.value
  };
}

function renderMembers() {
  const rows = memberPageData.members;
  membersTable.innerHTML = rows.length ? rows.map((member) => `
    <tr>
      <td>${escapeHtml(member.fullName)}<br><span class="muted-note">${escapeHtml(member.phone || "")}</span></td>
      <td>${escapeHtml(member.memberId)}</td>
      <td>${escapeHtml(member.senatorialDistrict || "—")} / ${escapeHtml(member.lga)} / ${escapeHtml(member.ward)}</td>
      <td>${escapeHtml(member.pollingUnit || "—")}</td>
      <td>${escapeHtml(member.groupName)}</td>
      <td>${escapeHtml(member.verificationStatus || member.status || "Pending Audit")}</td>
    </tr>`).join("") : '<tr><td colspan="6" class="muted-note">No matching member records.</td></tr>';
  const first = memberPageData.total ? (memberPageData.page - 1) * memberPageData.pageSize + 1 : 0;
  const last = Math.min(memberPageData.page * memberPageData.pageSize, memberPageData.total);
  document.getElementById("membersPaginationInfo").textContent =
    `Showing ${first}–${last} of ${memberPageData.total} matching member records`;
  document.getElementById("membersPreviousPage").disabled = memberPageData.page <= 1;
  document.getElementById("membersNextPage").disabled =
    memberPageData.page >= memberPageData.totalPages;
}

function renderBreakdown() {
  const districts = overview.districts || [];
  const maximum = Math.max(1, ...districts.map((district) => Number(district.count) || 0));
  lgaBreakdown.innerHTML = districts.length ? districts.map((district) => `
    <div class="breakdown-row">
      <span>${escapeHtml(district.name)}</span>
      <span class="breakdown-track"><span class="breakdown-fill" style="display:block;width:${Math.round((district.count || 0) / maximum * 100)}%"></span></span>
      <strong>${Number(district.count) || 0}</strong>
    </div>`).join("") : '<p class="muted-note">District statistics will appear once the official hierarchy is loaded.</p>';
}

function renderGroups() {
  groupAdminList.innerHTML = overview.groups.length ? overview.groups.map((group) => `
    <article class="clean-card">
      <div class="wizard-actions" style="margin:0;">
        <div>
          <strong>${escapeHtml(group.name)}</strong>
          <p class="muted-note">${escapeHtml(group.senatorialDistrict || "District pending")} · ${escapeHtml(group.lga)} · ${escapeHtml(group.ward)}${group.pollingUnit ? ` · ${escapeHtml(group.pollingUnit)}` : ""} · ${escapeHtml(group.referralCode)}</p>
          <span class="role-tag">${escapeHtml(group.status)}</span>
        </div>
        ${String(group.status).toLowerCase() === "pending approval"
          ? `<button type="button" class="btn-solid-orange btn-compact" data-group-status="Active" data-group-id="${escapeHtml(group.id)}">Approve</button>`
          : String(group.status).toLowerCase() === "active"
            ? `<button type="button" class="btn-outline-dark btn-compact" data-group-status="Suspended" data-group-id="${escapeHtml(group.id)}">Suspend</button>`
            : `<button type="button" class="btn-solid-orange btn-compact" data-group-status="Active" data-group-id="${escapeHtml(group.id)}">Reactivate</button>`}
      </div>
    </article>`).join("") : '<p class="muted-note">No groups are available.</p>';

  groupFilter.innerHTML = '<option value="">All groups</option>' + overview.groups.map((group) =>
    `<option value="${escapeHtml(group.id)}">${escapeHtml(group.name)}</option>`
  ).join("");
}

function renderAdverts() {
  adAdminList.innerHTML = adverts.length ? adverts.map((advert) => `
    <article class="clean-card">
      <strong>${escapeHtml(advert.title)}</strong>
      <p class="muted-note">${escapeHtml(advert.mediaType || "notice")} · ${advert.active ? "Published" : "Hidden"}</p>
      <button type="button" class="btn-outline-dark btn-compact" data-toggle-ad="${escapeHtml(advert.id)}" data-next-active="${!advert.active}">${advert.active ? "Hide update" : "Publish update"}</button>
    </article>`).join("") : '<p class="muted-note">No announcements have been published.</p>';
}

function setupLocationFilters() {
  options(districtFilter, hierarchy.districts, "All districts", districtName);
  options(document.getElementById("newGroupDistrict"), hierarchy.districts, "Select a district", districtName);
  updateAdminLgas();
  updateGroupLgas();
}

function getLgasForDistrict(name = "") {
  if (name) return hierarchy.districts.find((district) => districtName(district) === name)?.lgas || [];
  return hierarchy.districts.flatMap((district) => district.lgas || []);
}

function getWardsForLga(district, lga) {
  return getLgasForDistrict(district)
    .filter((item) => !lga || item.name === lga)
    .flatMap((item) => item.wards || []);
}

function updateAdminLgas() {
  options(lgaFilter, getLgasForDistrict(districtFilter.value), "All LGAs");
  updateAdminWards();
}

function updateAdminWards() {
  options(wardFilter, getWardsForLga(districtFilter.value, lgaFilter.value), "All wards");
  updateAdminPollingUnits();
}

function updateAdminPollingUnits() {
  const ward = getWardsForLga(districtFilter.value, lgaFilter.value)
    .find((item) => (typeof item === "string" ? item : item.name) === wardFilter.value);
  const units = typeof ward === "object" ? ward.pollingUnits || [] : [];
  options(pollingUnitFilter, units, "All polling units", (unit) => typeof unit === "string" ? unit : unit.code || unit.name);
  [...pollingUnitFilter.options].forEach((option, index) => {
    if (index && typeof units[index - 1] === "object") option.textContent = units[index - 1].name;
  });
}

function updateGroupLgas() {
  const districtSelect = document.getElementById("newGroupDistrict");
  const lgaSelect = document.getElementById("newGroupLga");
  const wardSelect = document.getElementById("newGroupWard");
  const puSelect = document.getElementById("newGroupPollingUnit");
  const district = hierarchy.districts.find((item) => districtName(item) === districtSelect.value);
  options(lgaSelect, district?.lgas || [], "Select an LGA");
  options(wardSelect, [], "Select a ward");
  options(puSelect, [], "Select a polling unit");
}

function updateGroupWards() {
  const district = hierarchy.districts.find((item) => districtName(item) === document.getElementById("newGroupDistrict").value);
  const lga = district?.lgas?.find((item) => item.name === document.getElementById("newGroupLga").value);
  options(document.getElementById("newGroupWard"), lga?.wards || [], "Select a ward");
  options(document.getElementById("newGroupPollingUnit"), [], "Select a polling unit");
}

function updateGroupPollingUnits() {
  const district = hierarchy.districts.find((item) => districtName(item) === document.getElementById("newGroupDistrict").value);
  const lga = district?.lgas?.find((item) => item.name === document.getElementById("newGroupLga").value);
  const wardSelect = document.getElementById("newGroupWard");
  const ward = lga?.wards?.find((item) => (typeof item === "string" ? item : item.name) === wardSelect.value);
  const units = typeof ward === "object" ? ward.pollingUnits || [] : [];
  options(document.getElementById("newGroupPollingUnit"), units, "Select a polling unit", (unit) => typeof unit === "string" ? unit : unit.code || unit.name);
  [...document.getElementById("newGroupPollingUnit").options].forEach((option, index) => {
    if (index && typeof units[index - 1] === "object") option.textContent = units[index - 1].name;
  });
}

async function loadAdminData() {
  const [overviewResponse, advertResponse] = await Promise.all([
    apiRequest("/api/admin/overview"),
    apiRequest("/api/admin/adverts")
  ]);
  overview = overviewResponse.overview || overviewResponse;
  adverts = advertResponse.adverts || [];
  document.getElementById("kpiMembers").textContent = String(overview.totalMembers ?? 0);
  document.getElementById("kpiGroups").textContent = String(overview.activeGroups ?? overview.groups.filter((group) => String(group.status).toLowerCase() === "active").length);
  document.getElementById("kpiLgas").textContent = String((hierarchy.districts || []).reduce((total, district) => total + (district.lgas || []).length, 0));
  renderMembers();
  renderBreakdown();
  renderGroups();
  renderAdverts();
  await loadMembersPage(1);
}

async function loadMembersPage(page = memberPage) {
  const requestId = ++memberRequestId;
  memberPage = page;
  const query = new URLSearchParams(Object.entries(selectedFilters()).filter(([, value]) => value));
  const search = searchInput.value.trim();
  if (search) query.set("q", search);
  query.set("page", String(page));
  query.set("pageSize", "100");
  membersTable.innerHTML = '<tr><td colspan="6" class="muted-note">Loading member records…</td></tr>';
  document.getElementById("membersPaginationInfo").textContent = "Loading member records…";
  const response = await apiRequest(`/api/admin/members?${query}`);
  if (requestId !== memberRequestId) return;
  memberPageData = response;
  renderMembers();
}

async function initialize() {
  try {
    const user = await apiRequest("/api/auth/me");
    if (!user.user || !["admin", "super_admin"].includes(user.user.role)) {
      location.replace("../login.html?next=pages/admin.html");
      return;
    }
    identity.textContent = `Authenticated administrator: ${user.user.displayName || user.user.username}`;
    const hierarchyResponse = await apiRequest("/api/hierarchy");
    hierarchy = hierarchyResponse.hierarchy || hierarchyResponse;
    setupLocationFilters();
    if (!hierarchy.authoritative) {
      identity.textContent += " · demo location data — replace with supplied official hierarchy";
    }
    await loadAdminData();
  } catch (error) {
    identity.className = "alert-box alert-error";
    identity.innerHTML = `${escapeHtml(error.message)} <a class="text-link" href="../login.html?next=pages/admin.html">Sign in</a>`;
  }
}

document.getElementById("adminLogoutBtn").addEventListener("click", async () => {
  try {
    await apiRequest("/api/auth/logout", { method: "POST", body: {} });
  } finally {
    location.replace("../login.html");
  }
});

document.getElementById("exportAllCsvBtn").addEventListener("click", async () => {
  try {
    const filters = selectedFilters();
    const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    const search = searchInput.value.trim();
    if (search) query.set("q", search);
    await downloadCsv(`/api/admin/members/export${query.size ? `?${query}` : ""}`, "support-group-members.csv");
  } catch (error) {
    identity.className = "alert-box alert-error";
    identity.textContent = `Export failed: ${error.message}`;
  }
});

document.getElementById("refreshAdminBtn").addEventListener("click", () => loadAdminData().catch((error) => {
  identity.className = "alert-box alert-error";
  identity.textContent = `Could not refresh data: ${error.message}`;
}));

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadMembersPage(1).catch((error) => {
    identity.className = "alert-box alert-error";
    identity.textContent = `Could not search member records: ${error.message}`;
  }), 250);
});
districtFilter.addEventListener("change", () => {
  updateAdminLgas();
  loadMembersPage(1).catch((error) => { identity.textContent = `Could not load member records: ${error.message}`; });
});
lgaFilter.addEventListener("change", () => {
  updateAdminWards();
  loadMembersPage(1).catch((error) => { identity.textContent = `Could not load member records: ${error.message}`; });
});
wardFilter.addEventListener("change", () => {
  updateAdminPollingUnits();
  loadMembersPage(1).catch((error) => { identity.textContent = `Could not load member records: ${error.message}`; });
});
pollingUnitFilter.addEventListener("change", () => loadMembersPage(1).catch((error) => {
  identity.textContent = `Could not load member records: ${error.message}`;
}));
groupFilter.addEventListener("change", () => loadMembersPage(1).catch((error) => {
  identity.textContent = `Could not load member records: ${error.message}`;
}));
document.getElementById("membersPreviousPage").addEventListener("click", () => {
  loadMembersPage(Math.max(1, memberPage - 1)).catch((error) => {
    identity.textContent = `Could not load member records: ${error.message}`;
  });
});
document.getElementById("membersNextPage").addEventListener("click", () => {
  loadMembersPage(memberPage + 1).catch((error) => {
    identity.textContent = `Could not load member records: ${error.message}`;
  });
});

groupAdminList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-group-status]");
  if (!button) return;
  button.disabled = true;
  try {
    await apiRequest(`/api/admin/groups/${encodeURIComponent(button.dataset.groupId)}/status`, {
      method: "PATCH",
      body: { status: button.dataset.groupStatus }
    });
    await loadAdminData();
  } catch (error) {
    identity.className = "alert-box alert-error";
    identity.textContent = `Group update failed: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("newGroupDistrict").addEventListener("change", updateGroupLgas);
document.getElementById("newGroupLga").addEventListener("change", updateGroupWards);
document.getElementById("newGroupWard").addEventListener("change", updateGroupPollingUnits);

document.getElementById("groupCreateForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await apiRequest("/api/admin/groups", {
      method: "POST",
      body: {
        name: document.getElementById("newGroupName").value.trim(),
        category: document.getElementById("newGroupCategory").value,
        senatorialDistrict: document.getElementById("newGroupDistrict").value,
        lga: document.getElementById("newGroupLga").value,
        ward: document.getElementById("newGroupWard").value,
        pollingUnit: document.getElementById("newGroupPollingUnit").value
      }
    });
    form.reset();
    updateGroupLgas();
    await loadAdminData();
  } catch (error) {
    identity.className = "alert-box alert-error";
    identity.textContent = `Group creation failed: ${error.message}`;
  } finally {
    submit.disabled = false;
  }
});

document.getElementById("adForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await apiRequest("/api/adverts", {
      method: "POST",
      body: {
        title: document.getElementById("adTitle").value.trim(),
        caption: document.getElementById("adCaption").value.trim(),
        mediaType: document.getElementById("adType").value,
        mediaUrl: document.getElementById("adMediaUrl").value.trim()
      }
    });
    form.reset();
    await loadAdminData();
  } catch (error) {
    identity.className = "alert-box alert-error";
    identity.textContent = `Publishing failed: ${error.message}`;
  } finally {
    submit.disabled = false;
  }
});

adAdminList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-toggle-ad]");
  if (!button) return;
  button.disabled = true;
  try {
    await apiRequest(`/api/adverts/${encodeURIComponent(button.dataset.toggleAd)}`, {
      method: "PATCH",
      body: { active: button.dataset.nextActive === "true" }
    });
    await loadAdminData();
  } catch (error) {
    identity.className = "alert-box alert-error";
    identity.textContent = `Update failed: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

initialize();
