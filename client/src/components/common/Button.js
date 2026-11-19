export const button = (label, options = {}) =>
  `<button type="${options.type || "button"} class="admin-button ${options.variant || "primary"}" ${options.disabled ? "disabled" : ""}>${label}</button>`;
