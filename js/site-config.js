const liveServerApi = location.port === "5500"
  ? `${location.protocol}//${location.hostname}:3000`
  : "";

window.SGM_CONFIG = Object.freeze({
  apiBaseUrl: liveServerApi,
  branding: Object.freeze({
    apcLogo: "/assets/apc-logo.png",
    kwaraLogo: "/assets/kwara-state-logo.png"
  })
});
