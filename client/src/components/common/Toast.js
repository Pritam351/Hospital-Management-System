export const toastRegion = () => '<div class="toast-region" aria-live="polite" aria-atomic="true"></div>';

export const showToast = (message, type = "success") => {
  let region = document.querySelector(".toast-region");
  if (!region) {
    region = document.createElement("div");
    region.className = "toast-region";
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    document.body.appendChild(region);
  }
  const item = document.createElement("div");
  item.className = `toast toast-${type}`;
  item.textContent = message;
  region.append(item);
  window.setTimeout(() => {
    item.classList.add("toast-fade-out");
    window.setTimeout(() => item.remove(), 250);
  }, 3500);
};
