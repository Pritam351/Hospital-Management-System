export const searchBar = (placeholder = "Search") =>
  `<label class="table-search"><span class="sr-only">${placeholder}</span><input type="search" data-table-search placeholder="${placeholder}" /></label>`;
