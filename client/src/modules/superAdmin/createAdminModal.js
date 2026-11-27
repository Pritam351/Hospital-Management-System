import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { esc } from "./charts.js";

const generateTempPassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let pwd = "";
  const arr = new Uint32Array(14);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i += 1) {
    pwd += chars[arr[i] % chars.length];
  }
  return pwd;
};

export const openCreateHospitalAdminModal = ({
  hospitalId,
  hospitalName,
  hospitalCode,
  onSuccess,
}) => {
  if (!hospitalId) {
    showToast("Please select a hospital first.", "error");
    return;
  }

  document.getElementById("sa-create-admin-dialog")?.remove();

  const dialog = document.createElement("dialog");
  dialog.id = "sa-create-admin-dialog";
  dialog.className = "sa-modal";
  dialog.innerHTML = `
    <div class="sa-modal-card">
      <div class="sa-modal-head">
        <div>
          <h3>Create Hospital Admin</h3>
          <p>Provision a <code>HOSPITAL_ADMIN</code> account scoped exclusively to this hospital.</p>
        </div>
        <button type="button" class="sa-modal-close" data-modal-close aria-label="Close">&times;</button>
      </div>
      <form data-modal-create-admin class="admin-form sa-modal-form">
        <label class="admin-field" style="grid-column:1/-1;">
          <span>Assigned Hospital (Locked)</span>
          <input type="text" value="${esc(hospitalName || "Selected Hospital")}${hospitalCode ? ` (${esc(hospitalCode)})` : ""}" disabled readonly />
        </label>
        <label class="admin-field">
          <span>Full Name <b>*</b></span>
          <input type="text" name="name" required maxlength="100" placeholder="Dr. Ananya Sharma" />
        </label>
        <label class="admin-field">
          <span>Email Address <b>*</b></span>
          <input type="email" name="email" required placeholder="ananya.admin@hospital.org" />
        </label>
        <label class="admin-field">
          <span>Phone Number</span>
          <input type="text" name="phone" maxlength="20" placeholder="+91 98765 00001" />
        </label>
        <label class="admin-field">
          <span>Temporary Password <b>*</b> (min 8 chars)</span>
          <div style="display:flex;gap:8px;">
            <input type="text" name="password" data-modal-pwd required minlength="8" maxlength="72" placeholder="Secure temporary password" />
            <button type="button" class="admin-button secondary" data-modal-gen-pwd>Generate</button>
          </div>
        </label>
        <p class="field-error" data-modal-error style="grid-column:1/-1;"></p>
        <div class="form-actions" style="gap:8px;">
          <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
          <button type="submit" class="admin-button primary" data-modal-submit>Create Hospital Admin</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(dialog);
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "true");
  }

  const close = () => {
    dialog.close?.();
    dialog.remove();
  };

  dialog.querySelectorAll("[data-modal-close]").forEach((btn) => {
    btn.addEventListener("click", close);
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });

  dialog.querySelector("[data-modal-gen-pwd]")?.addEventListener("click", () => {
    const input = dialog.querySelector("[data-modal-pwd]");
    if (input) input.value = generateTempPassword();
  });

  dialog.querySelector("[data-modal-create-admin]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const errEl = dialog.querySelector("[data-modal-error]");
    const submitBtn = dialog.querySelector("[data-modal-submit]");
    if (errEl) errEl.textContent = "";

    const fd = new FormData(form);
    const payload = {
      name: String(fd.get("name") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      phone: String(fd.get("phone") || "").trim() || null,
      password: String(fd.get("password") || ""),
    };

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating...";
    }

    try {
      const res = await api.post(`/hospitals/${hospitalId}/admin`, payload);
      showToast(`Hospital Admin ${res.user?.email || ""} created for ${hospitalCode || hospitalName}.`);
      close();
      if (onSuccess) onSuccess(res.user);
    } catch (err) {
      if (errEl) errEl.textContent = err.message || "Failed to create Hospital Admin.";
      showToast(err.message || "Failed to create Hospital Admin.", "error");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Create Hospital Admin";
      }
    }
  });
};
