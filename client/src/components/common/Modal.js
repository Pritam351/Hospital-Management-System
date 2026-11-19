export const confirmDialog = (id, title, body, action = "Confirm") =>
  `<dialog class="confirm-dialog" id="${id}"><form method="dialog"><h2>${title}</h2><p>${body}</p><div class="dialog-actions"><button class="admin-button secondary" value="cancel">Cancel</button><button class="admin-button danger" value="confirm">${action}</button></div></form></dialog>`;
