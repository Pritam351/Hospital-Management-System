export const loading = (label = "Loading information") => `<div class="state" role="status"><span class="spinner"></span>${label}</div>`;
export const empty = (title, detail) => `<section class="state"><h2>${title}</h2><p>${detail}</p></section>`;
export const unavailable = (detail) => `<section class="state state-error"><h2>Information is unavailable</h2><p>${detail}</p><button class="button button-secondary" onclick="location.reload()">Try again</button></section>`;
