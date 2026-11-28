const entries = {
  SUPER_ADMIN: [
    ["overview", "Platform overview"],
    ["hospitals", "Hospitals"],
    ["users", "Users"],
    ["financials", "Financials"],
  ],
  HOSPITAL_ADMIN: [
    ["overview", "Hospital overview"], ["hospital", "Hospital profile"], ["departments", "Departments"], ["doctors", "Doctors"], ["staff", "Staff"],
    ["schedules", "Doctor schedules"], ["appointments", "Appointments"], ["patients", "Patients"], ["laboratory", "Laboratory"],
    ["pharmacy", "Pharmacy"], ["billing", "Billing"],
  ],
  RECEPTIONIST: [["overview", "Reception"], ["patients", "Patients"], ["appointments", "Appointments"], ["queue", "Waiting queue"], ["billing", "Billing"]],
  DOCTOR: [["overview", "Today"], ["appointments", "Appointments"], ["patients", "Patients"], ["encounters", "Encounters"], ["prescriptions", "Prescriptions"], ["laboratory", "Laboratory"]],
  NURSE: [["overview", "Nursing"], ["appointments", "Appointments"], ["patients", "Patients"], ["encounters", "Encounters"], ["laboratory", "Laboratory"]],
  LAB_TECHNICIAN: [["overview", "Laboratory"], ["laboratory", "Laboratory"]],
  PHARMACIST: [["overview", "Pharmacy"], ["pharmacy", "Pharmacy"], ["prescriptions", "Prescriptions"]],
  ACCOUNTANT: [["overview", "Billing"], ["analytics", "Financial analytics"], ["billing", "Billing"], ["payments", "Payments"]],
  PATIENT: [
    ["overview", "My Health"],
    ["appointments", "My Appointments"],
    ["records", "Medical Records"],
    ["prescriptions", "Prescriptions"],
    ["laboratory", "Lab Reports"],
    ["billing", "Bills & Invoices"],
    ["profile", "My Profile"],
  ],
};
export const navigationFor = (role) => entries[role] || [];
export const roleLabel = (role) => (role || "").split("_").map((word) => word[0] + word.slice(1).toLowerCase()).join(" ");
