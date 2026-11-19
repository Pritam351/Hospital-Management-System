import { roleLabel } from "../../config/rolesConfig.js";
export const adminHeader = (user, title) => {
  const name = user.name || "MEDCORE user";
  return `<header class="admin-header"><button class="sidebar-toggle" data-sidebar-toggle aria-controls="admin-sidebar" aria-label="Toggle navigation">Menu</button><div><p class="breadcrumbs">MEDCORE / ${roleLabel(user.role)}</p><h1>${title}</h1></div><div class="header-profile"><span aria-hidden="true">${name.slice(0, 1)}</span><div><strong>${name}</strong><small>${roleLabel(user.role)}</small></div></div></header>`;
};
