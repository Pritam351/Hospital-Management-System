export const toastRegion = () => '<div class="toast-region" aria-live="polite" aria-atomic="true"></div>';
export const showToast = (message, type = "success") => {
  const region = document.querySelector(".toast-region");
  if (!region) return;
  const item = document.createElement("div");
  item.className = `toast toast-${type}`;
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => item.remove(), 4000);
};
