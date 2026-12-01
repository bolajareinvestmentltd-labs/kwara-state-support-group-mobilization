export const APP_CONFIG = Object.freeze({
  apiBaseUrl: window.SGM_CONFIG?.apiBaseUrl || "",
  branding: Object.freeze({
    apcLogo: window.SGM_CONFIG?.branding?.apcLogo || "",
    kwaraLogo: window.SGM_CONFIG?.branding?.kwaraLogo || ""
  })
});
