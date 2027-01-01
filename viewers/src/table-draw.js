// A table edge to edge, its first row the head that stays as the rest scrolls, each cell drawn as its words. A column of numbers alone stands at the right,
// its head with it, as a spreadsheet's does: counts, sums of money and shares, a blank or a dash among them being none. An order's number or a day is no number.
const BLANK = /^(?:|[-–—]+|n\/a)$/i, NUMBER = /^\(?[+\-−]?\s?[$€£¥￥]?\s?[+\-−]?(?:\d+|\d{1,3}(?:[,.\s]\d{3})+)(?:[.,]\d+)?\s?[%$€£¥￥]?\)?$/;
const tableOf = (rows) => {
  const [head = [], ...body] = rows;
  const right = head.map((_, at) => { const held = body.map((row) => (row[at] ?? "").trim()).filter((one) => !BLANK.test(one)); return held.length > 0 && held.every((one) => NUMBER.test(one)); });
  const cells = (tag, row) => { const line = document.createElement("tr"); row.forEach((one, at) => { const cell = document.createElement(tag); cell.textContent = one; if (right[at]) cell.style.textAlign = "right"; line.append(cell); }); return line; };
  const table = document.createElement("table");
  const thead = document.createElement("thead"), tbody = document.createElement("tbody");
  thead.append(cells("th", head));
  for (const row of body) tbody.append(cells("td", row));
  table.append(thead, tbody);
  return table;
};
