export const pagination = (page, pages, total) =>
  `<div class="pagination"><span>${total} record${total === 1 ? "" : "s"}</span><span>Page ${page} of ${pages || 1}</span></div>`;
