import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { statusBadge } from "../../components/common/Table.js";
import { loader } from "../../components/common/Loader.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const renderHospitalProfile = (hospital) => {
  const addr = hospital.address || {};
  return `
    <section class="page-heading">
      <div>
        <h2>Hospital Profile</h2>
        <p>Review and manage your hospital's operational profile and public information.</p>
      </div>
    </section>

    <div class="card-grid">
      <article class="profile-card">
        <h3>Hospital Identity</h3>
        <div class="admin-details-grid">
          <div class="admin-detail-item">
            <label>Hospital Name</label>
            <span>${esc(hospital.name)}</span>
          </div>
          <div class="admin-detail-item">
            <label>Hospital Code</label>
            <span><code>${esc(hospital.code)}</code></span>
          </div>
          <div class="admin-detail-item">
            <label>Verification Status</label>
            <div>${statusBadge(hospital.status)}</div>
          </div>
          <div class="admin-detail-item">
            <label>Operational Status</label>
            <div>${statusBadge(hospital.isActive ? "ACTIVE" : "INACTIVE")}</div>
          </div>
          <div class="admin-detail-item">
            <label>Onboarding Date</label>
            <span>${hospital.createdAt ? new Date(hospital.createdAt).toLocaleDateString() : "—"}</span>
          </div>
          <div class="admin-detail-item">
            <label>Verified At</label>
            <span>${hospital.verifiedAt ? new Date(hospital.verifiedAt).toLocaleDateString() : "Pending verification"}</span>
          </div>
        </div>
      </article>

      <article class="profile-card">
        <h3>Contact & Location</h3>
        <div class="admin-details-grid">
          <div class="admin-detail-item">
            <label>Official Email</label>
            <span>${esc(hospital.email)}</span>
          </div>
          <div class="admin-detail-item">
            <label>Official Phone</label>
            <span>${esc(hospital.phone)}</span>
          </div>
          <div class="admin-detail-item">
            <label>Street Address</label>
            <span>${esc(addr.street || "Not specified")}</span>
          </div>
          <div class="admin-detail-item">
            <label>City & State</label>
            <span>${esc(addr.city || "")}${addr.city && addr.state ? ", " : ""}${esc(addr.state || "")}</span>
          </div>
          <div class="admin-detail-item">
            <label>Postal Code</label>
            <span>${esc(addr.postalCode || "—")}</span>
          </div>
          <div class="admin-detail-item">
            <label>Country</label>
            <span>${esc(addr.country || "India")}</span>
          </div>
        </div>
      </article>
    </div>

    <details class="create-panel" open>
      <summary>Edit permitted hospital information</summary>
      <form data-hospital-form class="admin-form">
        <div class="form-section-title">General Information</div>
        <label class="admin-field">
          <span>Hospital name <b aria-hidden="true">*</b></span>
          <input name="name" value="${esc(hospital.name)}" required maxlength="150" />
        </label>
        <label class="admin-field">
          <span>Hospital code (Platform identifier)</span>
          <input value="${esc(hospital.code)}" disabled style="background:var(--surface-2);color:var(--muted);cursor:not-allowed;" />
        </label>

        <div class="form-section-title">Contact Information</div>
        <label class="admin-field">
          <span>Official email <b aria-hidden="true">*</b></span>
          <input type="email" name="email" value="${esc(hospital.email)}" required />
        </label>
        <label class="admin-field">
          <span>Official phone <b aria-hidden="true">*</b></span>
          <input type="tel" name="phone" value="${esc(hospital.phone)}" required maxlength="20" />
        </label>

        <div class="form-section-title">Physical Address</div>
        <label class="admin-field">
          <span>Street address</span>
          <input name="street" value="${esc(addr.street || "")}" />
        </label>
        <label class="admin-field">
          <span>City</span>
          <input name="city" value="${esc(addr.city || "")}" />
        </label>
        <label class="admin-field">
          <span>State</span>
          <input name="state" value="${esc(addr.state || "")}" />
        </label>
        <label class="admin-field">
          <span>Postal code</span>
          <input name="postalCode" value="${esc(addr.postalCode || "")}" />
        </label>
        <label class="admin-field">
          <span>Country</span>
          <input name="country" value="${esc(addr.country || "India")}" />
        </label>

        <div class="form-actions">
          <button type="submit" class="admin-button primary" data-save-btn>Save profile changes</button>
        </div>
      </form>
    </details>
  `;
};

export const bindHospitalProfile = (hospital, onUpdated) => {
  const form = document.querySelector("[data-hospital-form]");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const saveBtn = form.querySelector("[data-save-btn]");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    const payload = {
      name: fd.get("name").trim(),
      email: fd.get("email").trim(),
      phone: fd.get("phone").trim(),
      address: {
        street: fd.get("street").trim(),
        city: fd.get("city").trim(),
        state: fd.get("state").trim(),
        postalCode: fd.get("postalCode").trim(),
        country: fd.get("country").trim() || "India",
      },
    };

    try {
      const res = await api.patch(`/hospitals/${hospital._id}`, payload);
      showToast("Hospital details updated successfully.");
      if (onUpdated) onUpdated(res.hospital);
    } catch (err) {
      showToast(err.message || "Failed to update hospital details", "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save profile changes";
    }
  });
};
