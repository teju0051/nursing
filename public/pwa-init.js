window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.__khDeferredInstallPrompt = e;
  window.dispatchEvent(new Event("kh-install-prompt-ready"));
});

window.addEventListener("appinstalled", function () {
  window.__khDeferredInstallPrompt = null;
  try {
    window.localStorage.setItem("kh_nursing_app_installed", "1");
  } catch (err) {
    // ignore storage errors
  }
  window.dispatchEvent(new Event("kh-app-installed"));
});
