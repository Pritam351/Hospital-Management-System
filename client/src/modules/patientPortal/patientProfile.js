/**
 * Patient Portal — My Profile
 *
 * Displays the patient's demographic record. Only the permitted fields
 * (phone, email, address, emergencyContact) can be edited by the patient.
 * MRN, name, DOB, gender and blood group are read-only.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try { return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return String(dateStr); }
};

export const renderPatientProfile = (patient) => `
  <section class="page-heading">
    <div>
      <h2>My Profile</h2>
      <p>Your personal information as registered with the hospital.</p>
    </div>
  </section>

  <section class="data-panel" style="max-width:720px">
    <h3 class="panel-title">Identity &amp; Demographics</h3>
    <dl class="detail-list">
      <dt>MRN</dt><dd><code>${esc(patient.mrn)}</code></dd>
      <dt>First Name</dt><dd>${esc(patient.firstName)}</dd>
      <dt>Last Name</dt><dd>${esc(patient.lastName || "—")}</dd>
      <dt>Date of Birth</dt><dd>${fmt(patient.dateOfBirth)}</dd>
      <dt>Gender</dt><dd>${esc(patient.gender || "—")}</dd>
      <dt>Blood Group</dt><dd>${esc(patient.bloodGroup || "—")}</dd>
    </dl>
  </section>

  <section class="data-panel" style="max-width:720px">
    <h3 class="panel-title">Contact Information <small style="font-weight:normal;color:var(--text-secondary)">(editable)</small></h3>
    <form data-patient-profile-form class="admin-form" style="margin-top:1rem">
      <label class="admin-field">
        <span>Phone</span>
        <input name="phone" type="tel" value="${esc(patient.phone || "")}" required>
      </label>
      <label class="admin-field">
        <span>Email</span>
        <input name="email" type="email" value="${esc(patient.email || "")}">
      </label>
      <fieldset style="border:1px solid var(--border);border-radius:6px;padding:1rem;margin-top:1rem">
        <legend style="padding:0 0.5rem;font-weight:600">Address</legend>
        <label class="admin-field"><span>Street</span><input name="address.street" value="${esc(patient.address?.street || "")}"></label>
        <label class="admin-field"><span>City</span><input name="address.city" value="${esc(patient.address?.city || "")}"></label>
        <label class="admin-field"><span>State</span><input name="address.state" value="${esc(patient.address?.state || "")}"></label>
        <label class="admin-field"><span>Postal Code</span><input name="address.postalCode" value="${esc(patient.address?.postalCode || "")}"></label>
        <label class="admin-field"><span>Country</span><input name="address.country" value="${esc(patient.address?.country || "India")}"></label>
      </fieldset>
      <fieldset style="border:1px solid var(--border);border-radius:6px;padding:1rem;margin-top:1rem">
        <legend style="padding:0 0.5rem;font-weight:600">Emergency Contact</legend>
        <label class="admin-field"><span>Name</span><input name="emergencyContact.name" value="${esc(patient.emergencyContact?.name || "")}"></label>
        <label class="admin-field"><span>Relationship</span><input name="emergencyContact.relationship" value="${esc(patient.emergencyContact?.relationship || "")}"></label>
        <label class="admin-field"><span>Phone</span><input name="emergencyContact.phone" value="${esc(patient.emergencyContact?.phone || "")}"></label>
      </fieldset>
      <p class="field-error" data-profile-error></p>
      <div class="form-actions" style="margin-top:1rem">
        <button class="admin-button primary">Save changes</button>
      </div>
    </form>
  </section>`;

export const bindPatientProfile = (onRefresh) => {
  document.querySelector("[data-patient-profile-form]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const errorEl = document.querySelector("[data-profile-error]");
    if (errorEl) errorEl.textContent = "";
    const data = Object.fromEntries(new FormData(event.currentTarget));

    // Reconstruct nested objects from dot-notation keys.
    const payload = {};
    for (const [key, value] of Object.entries(data)) {
      if (key.includes(".")) {
        const [parent, child] = key.split(".");
        payload[parent] = payload[parent] || {};
        payload[parent][child] = value;
      } else {
        payload[key] = value;
      }
    }

    try {
      await api.patch("/patients/me", payload);
      showToast("Profile updated successfully.", "success");
      if (onRefresh) onRefresh();
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message;
      showToast(err.message, "error");
    }
  });
};
