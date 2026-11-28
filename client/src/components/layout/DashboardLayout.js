import { adminSidebar } from "./Sidebar.js";
import { adminHeader } from "./Header.js";
import { toastRegion } from "../common/Toast.js";

export const dashboardLayout = (user, current, title, content) =>
  `<div class="admin-shell">${adminSidebar(user, current)}<div class="sidebar-backdrop" data-sidebar-backdrop aria-hidden="true"></div><div class="admin-workspace">${adminHeader(user, title)}<main class="admin-main">${content}</main></div>${toastRegion()}</div>`;
