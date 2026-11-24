/**
 * Patient Portal — My Profile
 *
 * Displays the patient's demographic record. Only permitted fields
 * (phone, email, address, emergencyContact) can be edited by the patient.
 * MRN, name, DOB, gender and blood group are hospital-verified read-only records.
 */
import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";

const esc = (value = "") =>
  String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(dateStr);
  }
};

export const renderPatientProfile = (patient) => `
  <section class="page-heading">
    <div>
      <h2>My Profile</h2>
      <p>Your personal information and contact details registered with the hospital.</p>
    </div>
  </section>

  <div class="profile-wrapper">
    <!-- Section 1: Identity & Demographics (Read-only) -->
    <section class="data-panel" style="margin-bottom: 20px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; border-bottom: 1px solid var(--border); padding-bottom: 10px;">
        <div>
          <h3 style="margin: 0; font-size: 16px; font-weight: 600; color: var(--text);">Identity &amp; Demographics</h3>
          <p style="margin: 2px 0 0; font-size: 12px; color: var(--muted);">Hospital-verified patient record</p>
        </div>
        <span class="status-badge neutral" style="font-size: 11px;">Read-only</span>
      </div>
      <div class="profile-grid-2">
        <div class="admin-detail-item">
          <label>Medical Record Number (MRN)</label>
          <div><code style="font-size: 13px; font-weight: 600; color: var(--primary); background: var(--surface-2); padding: 3px 8px; border-radius: 4px;">${esc(patient.mrn)}</code></div>
        </div>
        <div class="admin-detail-item">
          <label>First Name</label>
          <div>${esc(patient.firstName || "—")}</div>
        </div>
        <div class="admin-detail-item">
          <label>Last Name</label>
          <div>${esc(patient.lastName || "—")}</div>
        </div>
        <div class="admin-detail-item">
          <label>Date of Birth</label>
          <div>${fmt(patient.dateOfBirth)}</div>
        </div>
        <div class="admin-detail-item">
          <label>Gender</label>
          <div>${esc(patient.gender || "—")}</div>
        </div>
        <div class="admin-detail-item">
          <label>Blood Group</label>
          <div>${esc(patient.bloodGroup || "—")}</div>
        </div>
      </div>
    </section>

    <!-- Profile Edit Form -->
    <form data-patient-profile-form novalidate>
      <!-- Section 2: Contact Information -->
      <section class="data-panel" style="margin-bottom: 20px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; border-bottom: 1px solid var(--border); padding-bottom: 10px;">
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 600; color: var(--text);">Contact Information</h3>
            <p style="margin: 2px 0 0; font-size: 12px; color: var(--muted);">Primary telephone number and email address for appointments</p>
          </div>
          <span class="status-badge success" style="font-size: 11px;">Editable</span>
        </div>
        <div class="profile-grid-2">
          <label class="admin-field">
            <span>Phone Number <b>*</b></span>
            <input name="phone" type="tel" value="${esc(patient.phone || "")}" required placeholder="e.g. +91 9876543210" autocomplete="tel">
            <span class="field-error" data-error-for="phone"></span>
          </label>
          <label class="admin-field">
            <span>Email Address</span>
            <input name="email" type="email" value="${esc(patient.email || "")}" placeholder="e.g. patient@example.com" autocomplete="email">
            <span class="field-error" data-error-for="email"></span>
          </label>
        </div>
      </section>

      <!-- Sections 3 & 4: Residential Address & Emergency Contact -->
      <div class="profile-cards-row">
        <!-- Section 3: Residential Address -->
        <section class="data-panel" style="display: flex; flex-direction: column;">
          <div style="margin-bottom: 16px; border-bottom: 1px solid var(--border); padding-bottom: 10px;">
            <h3 style="margin: 0; font-size: 16px; font-weight: 600; color: var(--text);">Residential Address</h3>
            <p style="margin: 2px 0 0; font-size: 12px; color: var(--muted);">Current residential location for healthcare records</p>
          </div>
          <div class="profile-address-grid">
            <label class="admin-field full-span">
              <span>Street Address</span>
              <input name="address.street" value="${esc(patient.address?.street || "")}" placeholder="House no., street, locality" autocomplete="street-address">
              <span class="field-error" data-error-for="address.street"></span>
            </label>
            <label class="admin-field">
              <span>City</span>
              <input name="address.city" value="${esc(patient.address?.city || "")}" placeholder="City" autocomplete="address-level2">
              <span class="field-error" data-error-for="address.city"></span>
            </label>
            <label class="admin-field">
              <span>State</span>
              <input name="address.state" value="${esc(patient.address?.state || "")}" placeholder="State / Province" autocomplete="address-level1">
              <span class="field-error" data-error-for="address.state"></span>
            </label>
            <label class="admin-field">
              <span>Postal Code</span>
              <input name="address.postalCode" value="${esc(patient.address?.postalCode || "")}" placeholder="PIN code" autocomplete="postal-code">
              <span class="field-error" data-error-for="address.postalCode"></span>
            </label>
            <label class="admin-field">
              <span>Country</span>
              <input name="address.country" value="${esc(patient.address?.country || "India")}" placeholder="Country" autocomplete="country-name">
              <span class="field-error" data-error-for="address.country"></span>
            </label>
          </div>
        </section>

        <!-- Section 4: Emergency Contact -->
        <section class="data-panel" style="display: flex; flex-direction: column;">
          <div style="margin-bottom: 16px; border-bottom: 1px solid var(--border); padding-bottom: 10px;">
            <h3 style="margin: 0; font-size: 16px; font-weight: 600; color: var(--text);">Emergency Contact</h3>
            <p style="margin: 2px 0 0; font-size: 12px; color: var(--muted);">Designated contact person in case of medical emergency</p>
          </div>
          <div style="display: grid; gap: 14px;">
            <label class="admin-field">
              <span>Contact Name</span>
              <input name="emergencyContact.name" value="${esc(patient.emergencyContact?.name || "")}" placeholder="Full name of emergency contact">
              <span class="field-error" data-error-for="emergencyContact.name"></span>
            </label>
            <label class="admin-field">
              <span>Relationship</span>
              <input name="emergencyContact.relationship" value="${esc(patient.emergencyContact?.relationship || "")}" placeholder="e.g. Spouse, Parent, Sibling, Guardian">
              <span class="field-error" data-error-for="emergencyContact.relationship"></span>
            </label>
            <label class="admin-field">
              <span>Phone Number</span>
              <input name="emergencyContact.phone" type="tel" value="${esc(patient.emergencyContact?.phone || "")}" placeholder="Contact phone number">
              <span class="field-error" data-error-for="emergencyContact.phone"></span>
            </label>
          </div>
        </section>
      </div>

      <p class="field-error" data-profile-error style="margin: 0 0 12px;"></p>

      <div class="profile-actions">
        <button type="button" class="admin-button secondary" data-cancel-profile>Cancel</button>
        <button type="submit" class="admin-button primary" data-save-profile>Save Changes</button>
      </div>
    </form>
  </div>
`;

export const bindPatientProfile = (onRefresh) => {
  const form = document.querySelector("[data-patient-profile-form]");
  if (!form) return;

  const cancelBtn = document.querySelector("[data-cancel-profile]");
  cancelBtn?.addEventListener("click", () => {
    if (onRefresh) onRefresh();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const errorEl = document.querySelector("[data-profile-error]");
    const phoneError = document.querySelector("[data-error-for='phone']");
    const emailError = document.querySelector("[data-error-for='email']");

    if (errorEl) errorEl.textContent = "";
    if (phoneError) phoneError.textContent = "";
    if (emailError) emailError.textContent = "";

    const formData = new FormData(form);
    const phone = (formData.get("phone") || "").trim();
    const email = (formData.get("email") || "").trim();

    let hasValidationError = false;

    if (!phone) {
      if (phoneError) phoneError.textContent = "Phone number is required.";
      hasValidationError = true;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (emailError) emailError.textContent = "Please enter a valid email address.";
      hasValidationError = true;
    }

    if (hasValidationError) {
      if (errorEl) errorEl.textContent = "Please resolve the errors highlighted above.";
      return;
    }

    const payload = {
      phone,
      email: email || undefined,
      address: {
        street: (formData.get("address.street") || "").trim(),
        city: (formData.get("address.city") || "").trim(),
        state: (formData.get("address.state") || "").trim(),
        postalCode: (formData.get("address.postalCode") || "").trim(),
        country: (formData.get("address.country") || "India").trim(),
      },
      emergencyContact: {
        name: (formData.get("emergencyContact.name") || "").trim(),
        relationship: (formData.get("emergencyContact.relationship") || "").trim(),
        phone: (formData.get("emergencyContact.phone") || "").trim(),
      },
    };

    const saveBtn = form.querySelector("[data-save-profile]");
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }

    try {
      await api.patch("/patients/me", payload);
      showToast("Profile updated successfully.", "success");
      if (onRefresh) onRefresh();
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message || "Failed to update profile.";
      showToast(err.message || "Failed to update profile.", "error");
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Changes";
      }
    }
  });
};
