import { ACCORDION_ITEMS } from "../data.js";
import { apiRequest, uploadedAssetUrl } from "../api.js";
import { mountChrome, escapeHtml } from "../ui.js";

mountChrome("");

const accordionContainer = document.getElementById("accordionContainer");
let openId = ACCORDION_ITEMS[0]?.id || null;

function renderAccordions() {
  accordionContainer.innerHTML = ACCORDION_ITEMS.map((item) => {
    const isOpen = item.id === openId;
    return `
      <div class="accordion-item">
        <button type="button" class="accordion-trigger" data-acc-id="${escapeHtml(item.id)}" aria-expanded="${isOpen}">
          <span>${escapeHtml(item.title)}</span><span>${isOpen ? "⌃" : "⌄"}</span>
        </button>
        <div class="accordion-panel" ${isOpen ? "" : "hidden"}><p>${escapeHtml(item.body)}</p></div>
      </div>`;
  }).join("");
}

accordionContainer.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-acc-id]");
  if (!trigger) return;
  openId = openId === trigger.dataset.accId ? null : trigger.dataset.accId;
  renderAccordions();
});
renderAccordions();

const tabs = [...document.querySelectorAll(".pill-tab")];
tabs.forEach((tab) => tab.addEventListener("click", () => {
  tabs.forEach((item) => item.classList.remove("is-active"));
  tab.classList.add("is-active");
  const targetId = tab.dataset.target;
  if (targetId?.startsWith("acc-")) {
    openId = targetId;
    renderAccordions();
  } else {
    document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth" });
  }
}));

document.getElementById("pillNextBtn")?.addEventListener("click", () => {
  const index = tabs.findIndex((tab) => tab.classList.contains("is-active"));
  tabs[(index + 1) % tabs.length]?.click();
});
document.getElementById("jumpSelect")?.addEventListener("change", (event) => {
  document.querySelector(event.target.value)?.scrollIntoView({ behavior: "smooth" });
});

const advertList = document.getElementById("advertsList");
const advertPosition = document.getElementById("advertPosition");
let activeAds = [];
let advertIndex = 0;

function renderAdvert() {
  const advert = activeAds[advertIndex];
  if (!advert) {
    advertPosition.textContent = "0 updates";
    advertList.innerHTML = '<p class="muted-note">No active bulletins right now.</p>';
    return;
  }
  const mediaUrl = uploadedAssetUrl(advert.mediaUrl);
  const mediaMarkup = mediaUrl && advert.mediaType === "video"
    ? `<video class="advert-media" controls preload="metadata" src="${escapeHtml(mediaUrl)}"></video>`
    : mediaUrl && advert.mediaType === "banner"
      ? `<img class="advert-media" src="${escapeHtml(mediaUrl)}" alt="${escapeHtml(advert.title)}" />`
      : `<div class="advert-placeholder">${advert.mediaType === "video" ? "Video announcement" : "Kwara State mobilization update"}</div>`;
  const cta = String(advert.ctaLink || "register.html");
  const safeCta = /^(?:https:\/\/|\/|\.\/|\.\.\/|[A-Za-z0-9][^:]*$)/i.test(cta) ? cta : "register.html";
  advertPosition.textContent = `${advertIndex + 1} of ${activeAds.length}`;
  advertList.innerHTML = `
    <article class="clean-card advert-card">
      ${mediaMarkup}<span class="role-tag">Official ${advert.mediaType === "video" ? "Video" : "Bulletin"}</span>
      <h3>${escapeHtml(advert.title)}</h3><p class="muted-note">${escapeHtml(advert.caption)}</p>
      <a href="${escapeHtml(safeCta)}" class="btn-solid-orange btn-compact">${escapeHtml(advert.ctaText || "Learn more")}</a>
    </article>`;
}

document.getElementById("previousAdvert")?.addEventListener("click", () => {
  if (activeAds.length) advertIndex = (advertIndex - 1 + activeAds.length) % activeAds.length;
  renderAdvert();
});
document.getElementById("nextAdvert")?.addEventListener("click", () => {
  if (activeAds.length) advertIndex = (advertIndex + 1) % activeAds.length;
  renderAdvert();
});

async function loadPublicData() {
  const stats = document.getElementById("liveStatsText");
  try {
    const [groupsResponse, advertsResponse, hierarchyResponse] = await Promise.all([
      apiRequest("/api/groups"),
      apiRequest("/api/adverts"),
      apiRequest("/api/hierarchy")
    ]);
    const groups = groupsResponse.groups || [];
    activeAds = (advertsResponse.adverts || []).filter((advert) => advert.active);
    advertIndex = 0;
    renderAdvert();
    const hierarchy = hierarchyResponse.hierarchy || hierarchyResponse;
    const lgaCount = (hierarchy.districts || []).reduce((count, district) => count + (district.lgas || []).length, 0);
    stats.textContent = `${lgaCount} LGAs listed · ${groups.filter((group) => String(group.status).toLowerCase() === "active").length} approved support groups${hierarchy.authoritative ? "" : " · demo locations; official district/ward/PU data pending"}.`;

    document.getElementById("groupsDirectory").innerHTML = groups.map((group) => `
      <article class="clean-card group-directory-card">
        <img class="group-logo" src="${escapeHtml(uploadedAssetUrl(group.logoUrl) || "/assets/app-icon.svg")}" alt="${escapeHtml(group.name)} logo">
        <span class="group-logo-fallback" hidden aria-hidden="true">SG</span>
        <div class="group-directory-details">
          <strong>${escapeHtml(group.name)}</strong>
          <p class="muted-note">${escapeHtml(group.senatorialDistrict || "District pending")} · ${escapeHtml(group.lga)} LGA · ${escapeHtml(group.ward)} Ward${group.pollingUnit ? ` · ${escapeHtml(group.pollingUnit)}` : ""} · ${escapeHtml(group.category || "General")}</p>
        </div>
        ${String(group.status).toLowerCase() === "active"
          ? `<a href="register.html?ref=${encodeURIComponent(group.referralCode)}" class="btn-solid-orange btn-compact">Join Group</a>`
          : '<span class="role-tag">Not accepting registrations</span>'}
      </article>`).join("") || '<p class="muted-note">No approved groups are currently listed.</p>';
    document.querySelectorAll(".group-directory-card img.group-logo").forEach((image) => {
      image.addEventListener("error", () => {
        image.hidden = true;
        if (image.nextElementSibling) image.nextElementSibling.hidden = false;
      }, { once: true });
    });
  } catch (error) {
    stats.textContent = `Live data is unavailable: ${error.message}. Start the backend service and refresh.`;
    document.getElementById("groupsDirectory").innerHTML = `<p class="alert-box alert-error">${escapeHtml(error.message)}</p>`;
    activeAds = [];
    renderAdvert();
  }
}

loadPublicData();
