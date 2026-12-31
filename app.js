// localStorage: "list" = [{ text, done, category, amount, note }]; "sort", "light" = "on" | "off".
// An item belongs to the nearest category above it.

let items = JSON.parse(localStorage.getItem("list")) || [];

const byId = (id) => document.getElementById(id);
const isOn = (name) => localStorage.getItem(name) === "on";

function save() {
  localStorage.setItem("list", JSON.stringify(items));
  draw();
}

function add(question, category) {
  const text = (prompt(question) || "").trim();
  if (!text) return;
  items.unshift({ text, done: false, category });
  save();
}

function toggle(item) {
  item.done = !item.done;
  save();
}

function remove(item) {
  items.splice(items.indexOf(item), 1);
  save();
}

// Case- and accent-insensitive, numeric order.
function aToZ(a, b) {
  return a.text.localeCompare(b.text, undefined, { sensitivity: "base", numeric: true });
}

// Sorts within each category.
function sorted() {
  const groups = [[]];
  for (const item of items) {
    if (item.category) groups.push([item], []);
    else groups.at(-1).push(item);
  }
  return groups.flatMap((group) => group.sort(aToZ));
}

function span(className, text) {
  const el = document.createElement("span");
  el.className = className;
  el.textContent = text;
  return el;
}

function circleButton(className, label, symbol, onclick) {
  const button = document.createElement("button");
  button.className = className;
  button.ariaLabel = label;
  button.onclick = onclick;
  button.append(span("box", symbol));
  return button;
}

function detailsMenu(item) {
  const menu = document.createElement("select");
  menu.ariaLabel = "Details of " + item.text;
  menu.add(new Option("Amount", "amount"));
  menu.add(new Option("Note", "note"));
  menu.selectedIndex = -1;
  menu.onpointerdown = (e) => e.stopPropagation(); // Holding the menu doesn't drag.
  menu.onchange = () => {
    const text = prompt(menu.selectedOptions[0].text + ": " + item.text, item[menu.value] || "");
    if (text !== null) item[menu.value] = text.trim();
    save();
  };
  return menu;
}

// Hold to drag. A swipe scrolls, which cancels the pointer.
function makeDraggable(row) {
  let hold, dragging = false;
  row.onpointerdown = (e) => {
    hold = setTimeout(() => {
      dragging = true;
      row.setPointerCapture(e.pointerId);
      row.classList.add("dragging");
    }, 400);
  };
  row.onpointermove = (e) => { if (dragging) drag(row, e.clientY); };
  row.ontouchmove = (e) => { if (dragging) e.preventDefault(); }; // Stops scrolling.
  row.onpointerup = row.onpointercancel = () => {
    clearTimeout(hold);
    if (!dragging) return;
    items = Array.from(row.parentNode.children, (li) => li.item);
    save();
  };
}

// Moves the neighbour, not the row: moving the row would end the pointer capture.
function drag(row, pointer) {
  const main = document.querySelector("main");
  const view = main.getBoundingClientRect();
  const y = Math.min(Math.max(pointer, view.top), view.bottom - 60); // Past these edges the list scrolls.
  main.scrollTop += Math.sign(pointer - y) * 10;

  const box = row.getBoundingClientRect();
  const offset = y - box.top - box.height / 2;
  const next = offset < 0 ? row.previousElementSibling : row.nextElementSibling;
  if (next && Math.abs(offset) > next.offsetHeight / 2) offset < 0 ? row.after(next) : row.before(next);
}

function drawRow(item) {
  const row = document.createElement("li");
  row.item = item;
  row.classList.toggle("done", item.done);
  row.classList.toggle("category", !!item.category);

  const text = span("text", item.text);
  text.append(span("note", item.note));
  row.append(
    circleButton("tick", (item.done ? "Untick " : "Tick ") + item.text, "✓", () => toggle(item)),
    text,
    span("amount", item.amount),
    item.done ? circleButton("bin", "Delete " + item.text, "", () => remove(item)) : detailsMenu(item),
  );
  if (!isOn("sort")) makeDraggable(row);
  return row;
}

function draw() {
  byId("sort").ariaPressed = isOn("sort");
  byId("theme").ariaPressed = isOn("light");
  document.documentElement.classList.toggle("light", isOn("light"));
  byId("list").replaceChildren(...(isOn("sort") ? sorted() : items).map(drawRow));
  byId("empty").hidden = items.length > 0;
}

function flip(name) {
  localStorage.setItem(name, isOn(name) ? "off" : "on");
  draw();
}

byId("add").onclick = () => add("New item", false);
byId("category").onclick = () => add("New category", true);
byId("sort").onclick = () => flip("sort");
byId("theme").onclick = () => flip("light");

draw();

navigator.storage.persist();

// The CSP requires a Trusted Types policy for worker URLs.
const policy = window.trustedTypes?.createPolicy("sw", { createScriptURL: (url) => url });
navigator.serviceWorker.register(policy ? policy.createScriptURL("/sw.js") : "/sw.js");
