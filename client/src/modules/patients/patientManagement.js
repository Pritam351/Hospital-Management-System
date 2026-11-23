import { api } from "../../core/api/apiClient.js";
import { showToast } from "../../components/common/Toast.js";
import { openEmrHistoryModal } from "../emr/emrHistory.js";
import { statusBadge } from "../../components/common/Table.js";

const esc = (val = "") => String(val ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const showActivationModal = (modalContainer, patient, activation) => {
  const token = activation.activationToken;
  const link = `${location.origin}/patient/activate${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  modalContainer.innerHTML = `
    <div class="admin-modal-backdrop" data-modal-close>
      <div class="admin-modal-content" onclick="event.stopPropagation()">
        <div class="admin-modal-header">
          <h3>Patient Portal Account Ready</h3>
          <button class="admin-modal-close" data-modal-close>&times;</button>
        </div>
        <div class="admin-note" style="margin-bottom:1rem">
          <p><strong>Patient:</strong> ${esc(patient.firstName)} ${esc(patient.lastName || "")} (MRN: <code>${esc(patient.mrn)}</code>)</p>
          <p><strong>Email:</strong> ${esc(activation.email || patient.email || "—")}</p>
          <p><strong>Status:</strong> Provisioned (Pending Activation)</p>
        </div>
        ${token ? `
          <label class="admin-field">
            <span>Activation Token (Dev Only)</span>
            <input type="text" readonly value="${esc(token)}" id="act-token-input" style="font-family:monospace;font-size:0.875rem;" />
          </label>
          <label class="admin-field">
            <span>Direct Activation Link</span>
            <input type="text" readonly value="${esc(link)}" id="act-link-input" style="font-family:monospace;font-size:0.875rem;" />
          </label>
          <div class="form-actions" style="margin-top:1rem">
            <button type="button" class="admin-button primary" id="copy-act-link-btn">Copy Link</button>
            <a class="admin-button secondary" href="${esc(link)}" target="_blank">Open Activation Page ↗</a>
          </div>
        ` : `
          <p class="admin-note">Activation instructions have been queued for delivery to the patient's registered contact.</p>
        `}
        <div class="form-actions" style="margin-top:1.5rem">
          <button type="button" class="admin-button neutral" data-modal-close>Close</button>
        </div>
      </div>
    </div>
  `;
  modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
  modalContainer.querySelector("#copy-act-link-btn")?.addEventListener("click", () => {
    const input = modalContainer.querySelector("#act-link-input");
    if (input) {
      input.select();
      navigator.clipboard?.writeText(input.value);
      showToast("Activation link copied to clipboard.");
    }
  });
};

export const renderPatientsView = (patients = [], role = "RECEPTIONIST") => {
  const canRegister = ["RECEPTIONIST", "HOSPITAL_ADMIN"].includes(role);

  return `
    <section class="page-heading">
      <div>
        <h2>Patient Directory & Registration</h2>
        <p>Register new patients, manage patient demographic records and schedule consultations.</p>
      </div>
    </section>

    ${canRegister ? `
      <details class="create-panel" data-create-panel>
        <summary>Register new patient</summary>
        <form data-register-patient-form class="admin-form">
          <div class="form-section-title">Personal Information</div>
          <label class="admin-field">
            <span>First Name <b aria-hidden="true">*</b></span>
            <input name="firstName" required placeholder="Given name" />
          </label>
          <label class="admin-field">
            <span>Last Name</span>
            <input name="lastName" placeholder="Family name" />
          </label>
          <label class="admin-field">
            <span>Date of Birth</span>
            <input type="date" name="dateOfBirth" />
          </label>
          <label class="admin-field">
            <span>Gender</span>
            <select name="gender">
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label class="admin-field">
            <span>Blood Group</span>
            <select name="bloodGroup">
              <option value="UNKNOWN">Unknown</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
          </label>

          <div class="form-section-title">Contact & Communication</div>
          <label class="admin-field">
            <span>Phone Number <b aria-hidden="true">*</b></span>
            <input type="tel" name="phone" required placeholder="+91 98765 43210" />
          </label>
          <label class="admin-field">
            <span>Email Address</span>
            <input type="email" name="email" placeholder="patient@example.com" />
          </label>

          <div class="form-section-title">Residential Address</div>
          <label class="admin-field">
            <span>Street Address</span>
            <input name="street" placeholder="Flat, Street, Area" />
          </label>
          <label class="admin-field">
            <span>City</span>
            <input name="city" placeholder="City" />
          </label>
          <label class="admin-field">
            <span>State</span>
            <input name="state" placeholder="State / Province" />
          </label>
          <label class="admin-field">
            <span>Postal Code</span>
            <input name="postalCode" placeholder="Postal / PIN code" />
          </label>

          <div class="form-section-title">Emergency Contact</div>
          <label class="admin-field">
            <span>Emergency Contact Name</span>
            <input name="ecName" placeholder="Next of kin / contact person" />
          </label>
          <label class="admin-field">
            <span>Relationship</span>
            <input name="ecRelation" placeholder="Spouse, Parent, Sibling, Friend" />
          </label>
          <label class="admin-field">
            <span>Emergency Contact Phone</span>
            <input type="tel" name="ecPhone" placeholder="+91 98765 00000" />
          </label>

          <div class="form-section-title">Patient Portal Access</div>
          <label class="admin-field" style="display:flex;align-items:center;gap:0.75rem;cursor:pointer;">
            <input type="checkbox" name="provisionAccount" value="true" style="width:auto;margin:0;" />
            <span>Provision linked Patient Portal account (requires valid email address above)</span>
          </label>

          <div class="form-actions">
            <button type="submit" class="admin-button primary">Complete patient registration</button>
          </div>
        </form>
      </details>
    ` : ""}

    <section class="data-panel">
      <div class="admin-toolbar">
        <div class="table-search" style="margin-bottom:0;max-width:400px;">
          <input type="search" placeholder="Search by MRN, patient name, or phone number..." data-patient-search />
        </div>
        <div class="admin-filters">
          <button type="button" class="admin-action-btn primary" data-search-submit-btn>Search</button>
        </div>
      </div>

      <div data-patient-table-wrapper>
        ${renderPatientsTable(patients, role)}
      </div>
    </section>

    <div data-patient-modal-container></div>
  `;
};

export const renderPatientsTable = (patients = [], role = "RECEPTIONIST") => {
  if (!patients.length) {
    return `<section class="admin-state"><h2>No patients found</h2><p>No patient records match your search criteria. You can register a new patient above.</p></section>`;
  }

  const canEdit = ["RECEPTIONIST", "HOSPITAL_ADMIN"].includes(role);

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>MRN</th>
            <th>Patient Name</th>
            <th>Phone</th>
            <th>Gender</th>
            <th>Date of Birth</th>
            <th>Blood Group</th>
            <th>Portal</th>
            <th>Registered</th>
            <th style="text-align:right">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${patients.map((p) => {
            const fullName = `${p.firstName} ${p.lastName || ""}`.trim();
            const dob = p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString() : "—";
            return `
              <tr data-patient-row="${p._id}">
                <td><code>${esc(p.mrn)}</code></td>
                <td><strong>${esc(fullName)}</strong></td>
                <td>${esc(p.phone)}</td>
                <td><small>${esc(p.gender || "—")}</small></td>
                <td>${dob}</td>
                <td><span class="status-badge neutral">${esc(p.bloodGroup || "—")}</span></td>
                <td>
                  ${p.userId
                    ? '<span class="status-badge success" title="Portal account linked">Linked</span>'
                    : '<span class="status-badge neutral" title="No portal account">Unlinked</span>'}
                </td>
                <td>${p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "—"}</td>
                <td style="text-align:right">
                  <div class="table-actions" style="justify-content:flex-end;">
                    <button type="button" class="admin-action-btn" data-action="view" data-id="${p._id}">View</button>
                    ${role === "DOCTOR" ? `<button type="button" class="admin-action-btn" data-action="emr" data-id="${p._id}" title="View Patient EMR History">EMR</button>` : ""}
                    ${canEdit ? `
                      <button type="button" class="admin-action-btn primary" data-action="edit" data-id="${p._id}">Edit</button>
                      <button type="button" class="admin-action-btn success" data-action="book" data-id="${p._id}">Book Appt</button>
                      ${!p.userId
                        ? `<button type="button" class="admin-action-btn secondary" data-action="provision" data-id="${p._id}" title="Provision patient portal account">Portal</button>`
                        : `<button type="button" class="admin-action-btn neutral" data-action="resend" data-id="${p._id}" title="Issue new activation token">Resend</button>`}
                    ` : ""}
                  </div>
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
};

export const bindPatientsView = (initialPatients = [], role = "RECEPTIONIST", reload, onBookForPatient = null) => {
  let currentList = [...initialPatients];
  const tableWrapper = document.querySelector("[data-patient-table-wrapper]");
  const searchInput = document.querySelector("[data-patient-search]");
  const searchBtn = document.querySelector("[data-search-submit-btn]");
  const modalContainer = document.querySelector("[data-patient-modal-container]");

  const performSearch = async () => {
    const term = (searchInput?.value || "").trim();
    if (!term) {
      currentList = [...initialPatients];
      if (tableWrapper) tableWrapper.innerHTML = renderPatientsTable(currentList, role);
      bindTableActions();
      return;
    }

    if (tableWrapper) tableWrapper.innerHTML = '<div class="admin-state"><div class="admin-spinner"></div><p>Searching patients...</p></div>';
    try {
      const res = await api.get(`/patients?search=${encodeURIComponent(term)}`);
      currentList = res.patients || [];
      if (tableWrapper) tableWrapper.innerHTML = renderPatientsTable(currentList, role);
      bindTableActions();
    } catch (err) {
      if (tableWrapper) tableWrapper.innerHTML = `<section class="admin-state state-error"><h2>Search failed</h2><p>${esc(err.message)}</p></section>`;
    }
  };

  const bindTableActions = () => {
    document.querySelectorAll("[data-patient-row] button[data-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        const patient = currentList.find((p) => p._id === id);
        if (!patient) return;

        if (action === "emr") {
          openEmrHistoryModal(modalContainer, id);
          return;
        }

        if (action === "view") {
          const addr = patient.address || {};
          const ec = patient.emergencyContact || {};
          const fullName = `${patient.firstName} ${patient.lastName || ""}`.trim();

          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Patient Details — ${esc(fullName)}</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <div class="admin-details-grid">
                  <div class="admin-detail-item"><label>Medical Record #</label><span><code>${esc(patient.mrn)}</code></span></div>
                  <div class="admin-detail-item"><label>Full Name</label><span>${esc(fullName)}</span></div>
                  <div class="admin-detail-item"><label>Primary Phone</label><span>${esc(patient.phone)}</span></div>
                  <div class="admin-detail-item"><label>Email Address</label><span>${esc(patient.email || "Not recorded")}</span></div>
                  <div class="admin-detail-item"><label>Date of Birth</label><span>${patient.dateOfBirth ? new Date(patient.dateOfBirth).toLocaleDateString() : "—"}</span></div>
                  <div class="admin-detail-item"><label>Gender</label><span>${esc(patient.gender || "—")}</span></div>
                  <div class="admin-detail-item"><label>Blood Group</label><div><span class="status-badge neutral">${esc(patient.bloodGroup || "—")}</span></div></div>
                  <div class="admin-detail-item"><label>Registered At</label><span>${patient.createdAt ? new Date(patient.createdAt).toLocaleDateString() : "—"}</span></div>
                  <div class="admin-detail-item"><label>Portal Access</label><div>${patient.userId ? '<span class="status-badge success">Linked</span>' : '<span class="status-badge neutral">Not provisioned</span>'}</div></div>
                  <div class="admin-detail-item" style="grid-column:1/-1;">
                    <label>Residential Address</label>
                    <span>${esc(addr.street || "")}${addr.street && addr.city ? ", " : ""}${esc(addr.city || "")}${addr.city && addr.state ? ", " : ""}${esc(addr.state || "")} ${esc(addr.postalCode || "")} (${esc(addr.country || "India")})</span>
                  </div>
                  <div class="admin-detail-item" style="grid-column:1/-1;">
                    <label>Emergency Contact</label>
                    <span>${esc(ec.name || "None")} ${ec.relationship ? `(${esc(ec.relationship)})` : ""} ${ec.phone ? `— Tel: ${esc(ec.phone)}` : ""}</span>
                  </div>
                </div>
                <div class="form-actions" style="margin-top:20px;">
                  <button class="admin-button primary" data-action-modal-book="${patient._id}">Book Appointment</button>
                  ${canEdit ? (
                    !patient.userId
                      ? `<button class="admin-button secondary" data-action-modal-provision="${patient._id}">Provision Portal</button>`
                      : `<button class="admin-button neutral" data-action-modal-resend="${patient._id}">Resend Token</button>`
                  ) : ""}
                  <button class="admin-button secondary" data-modal-close style="margin-left:auto;">Close</button>
                </div>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-action-modal-provision]")?.addEventListener("click", async () => {
            modalContainer.innerHTML = "";
            let email = patient.email;
            if (!email) {
              email = window.prompt(`Enter email address to provision portal access for ${fullName}:`);
              if (!email || !email.trim()) return;
            }
            try {
              const res = await api.post(`/patients/${patient._id}/provision`, { email: email.trim() });
              showToast("Portal account provisioned successfully.");
              reload();
              if (res.activationToken) {
                showActivationModal(modalContainer, patient, res);
              }
            } catch (err) {
              showToast(err.message || "Failed to provision portal account", "error");
            }
          });
          modalContainer.querySelector("[data-action-modal-resend]")?.addEventListener("click", async () => {
            modalContainer.innerHTML = "";
            try {
              const res = await api.post(`/patients/${patient._id}/resend-activation`, {});
              showToast("New activation token issued.");
              if (res.activationToken) {
                showActivationModal(modalContainer, patient, res);
              }
            } catch (err) {
              showToast(err.message || "Failed to resend activation", "error");
            }
          });
          modalContainer.querySelector("[data-action-modal-book]")?.addEventListener("click", () => {
            modalContainer.innerHTML = "";
            if (onBookForPatient) onBookForPatient(patient);
            else {
              history.pushState({}, "", "/app/appointments");
              window.dispatchEvent(new PopStateEvent("popstate"));
            }
          });
        } else if (action === "edit") {
          const addr = patient.address || {};
          const ec = patient.emergencyContact || {};
          const dob = patient.dateOfBirth ? new Date(patient.dateOfBirth).toISOString().slice(0, 10) : "";

          modalContainer.innerHTML = `
            <div class="admin-modal-backdrop" data-modal-close>
              <div class="admin-modal-content" onclick="event.stopPropagation()">
                <div class="admin-modal-header">
                  <h3>Edit Patient Demographics</h3>
                  <button class="admin-modal-close" data-modal-close>&times;</button>
                </div>
                <form data-edit-patient-form class="admin-form">
                  <div class="form-section-title">Demographics (MRN: ${esc(patient.mrn)})</div>
                  <label class="admin-field">
                    <span>First Name <b aria-hidden="true">*</b></span>
                    <input name="firstName" value="${esc(patient.firstName)}" required />
                  </label>
                  <label class="admin-field">
                    <span>Last Name</span>
                    <input name="lastName" value="${esc(patient.lastName || "")}" />
                  </label>
                  <label class="admin-field">
                    <span>Date of Birth</span>
                    <input type="date" name="dateOfBirth" value="${dob}" />
                  </label>
                  <label class="admin-field">
                    <span>Gender</span>
                    <select name="gender">
                      <option value="PREFER_NOT_TO_SAY" ${patient.gender === "PREFER_NOT_TO_SAY" ? "selected" : ""}>Prefer not to say</option>
                      <option value="MALE" ${patient.gender === "MALE" ? "selected" : ""}>Male</option>
                      <option value="FEMALE" ${patient.gender === "FEMALE" ? "selected" : ""}>Female</option>
                      <option value="OTHER" ${patient.gender === "OTHER" ? "selected" : ""}>Other</option>
                    </select>
                  </label>
                  <label class="admin-field">
                    <span>Blood Group</span>
                    <select name="bloodGroup">
                      <option value="UNKNOWN" ${patient.bloodGroup === "UNKNOWN" ? "selected" : ""}>Unknown</option>
                      ${["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => `<option value="${bg}" ${patient.bloodGroup === bg ? "selected" : ""}>${bg}</option>`).join("")}
                    </select>
                  </label>

                  <div class="form-section-title">Contact Information</div>
                  <label class="admin-field">
                    <span>Phone Number <b aria-hidden="true">*</b></span>
                    <input type="tel" name="phone" value="${esc(patient.phone)}" required />
                  </label>
                  <label class="admin-field">
                    <span>Email Address</span>
                    <input type="email" name="email" value="${esc(patient.email || "")}" />
                  </label>

                  <div class="form-section-title">Address & Emergency Contact</div>
                  <label class="admin-field">
                    <span>Street</span>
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
                    <span>Postal Code</span>
                    <input name="postalCode" value="${esc(addr.postalCode || "")}" />
                  </label>
                  <label class="admin-field">
                    <span>Emergency Contact Name</span>
                    <input name="ecName" value="${esc(ec.name || "")}" />
                  </label>
                  <label class="admin-field">
                    <span>Relationship</span>
                    <input name="ecRelation" value="${esc(ec.relationship || "")}" />
                  </label>
                  <label class="admin-field">
                    <span>Emergency Contact Phone</span>
                    <input type="tel" name="ecPhone" value="${esc(ec.phone || "")}" />
                  </label>

                  <div class="form-actions">
                    <button type="button" class="admin-button secondary" data-modal-close>Cancel</button>
                    <button type="submit" class="admin-button primary">Update demographics</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          modalContainer.querySelectorAll("[data-modal-close]").forEach((c) => c.addEventListener("click", () => { modalContainer.innerHTML = ""; }));
          modalContainer.querySelector("[data-edit-patient-form]").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              await api.patch(`/patients/${patient._id}`, {
                firstName: fd.get("firstName").trim(),
                lastName: fd.get("lastName").trim(),
                phone: fd.get("phone").trim(),
                email: fd.get("email").trim() || undefined,
                dateOfBirth: fd.get("dateOfBirth") || undefined,
                gender: fd.get("gender"),
                bloodGroup: fd.get("bloodGroup"),
                address: {
                  street: fd.get("street").trim(),
                  city: fd.get("city").trim(),
                  state: fd.get("state").trim(),
                  postalCode: fd.get("postalCode").trim(),
                  country: "India",
                },
                emergencyContact: {
                  name: fd.get("ecName").trim(),
                  relationship: fd.get("ecRelation").trim(),
                  phone: fd.get("ecPhone").trim(),
                },
              });
              showToast("Patient demographics updated.");
              modalContainer.innerHTML = "";
              reload();
            } catch (err) {
              showToast(err.message || "Failed to update demographics", "error");
            }
          });
        } else if (action === "book") {
          if (onBookForPatient) onBookForPatient(patient);
          else {
            history.pushState({}, "", "/app/appointments");
            window.dispatchEvent(new PopStateEvent("popstate"));
          }
        } else if (action === "provision") {
          let email = patient.email;
          if (!email) {
            const fullName = `${patient.firstName} ${patient.lastName || ""}`.trim();
            email = window.prompt(`Enter email address to provision portal access for ${fullName}:`);
            if (!email || !email.trim()) return;
          }
          try {
            const res = await api.post(`/patients/${patient._id}/provision`, { email: email.trim() });
            showToast("Portal account provisioned successfully.");
            reload();
            if (res.activationToken) {
              showActivationModal(modalContainer, patient, res);
            }
          } catch (err) {
            showToast(err.message || "Failed to provision portal account", "error");
          }
        } else if (action === "resend") {
          try {
            const res = await api.post(`/patients/${patient._id}/resend-activation`, {});
            showToast("New activation token issued.");
            if (res.activationToken) {
              showActivationModal(modalContainer, patient, res);
            }
          } catch (err) {
            showToast(err.message || "Failed to resend activation", "error");
          }
        }
      });
    });
  };

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      performSearch();
    }
  });
  searchBtn?.addEventListener("click", performSearch);
  bindTableActions();

  // Register patient form
  document.querySelector("[data-register-patient-form]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);

    const provisionAccount = fd.get("provisionAccount") === "true";
    const payload = {
      firstName: fd.get("firstName").trim(),
      lastName: fd.get("lastName").trim(),
      phone: fd.get("phone").trim(),
      email: fd.get("email").trim() || undefined,
      dateOfBirth: fd.get("dateOfBirth") || undefined,
      gender: fd.get("gender"),
      bloodGroup: fd.get("bloodGroup"),
      provisionAccount,
      address: {
        street: fd.get("street").trim(),
        city: fd.get("city").trim(),
        state: fd.get("state").trim(),
        postalCode: fd.get("postalCode").trim(),
        country: "India",
      },
      emergencyContact: {
        name: fd.get("ecName").trim(),
        relationship: fd.get("ecRelation").trim(),
        phone: fd.get("ecPhone").trim(),
      },
    };

    try {
      const res = await api.post("/patients", payload);
      const newPatient = res.patient;
      showToast(`Patient registered successfully with MRN ${newPatient.mrn}.`);
      form.reset();
      reload();
      if (res.activation?.activationToken) {
        showActivationModal(modalContainer, newPatient, res.activation);
      }
    } catch (err) {
      showToast(err.message || "Failed to register patient", "error");
    }
  });
};
