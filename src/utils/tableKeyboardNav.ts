const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const NAVIGABLE_SELECTOR = [
  'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]):not([disabled]):not([readonly])',
  "textarea:not([disabled]):not([readonly])",
  "select:not([disabled])",
].join(", ");

function isVisible(el: HTMLElement | null): boolean {
  if (!el || (el as HTMLInputElement).disabled) return false;
  if (el.closest("[hidden], [aria-hidden='true']")) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

function shouldSkipNavigation(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return true;
  if (target.isContentEditable) return true;
  if (target.closest("[data-no-keyboard-nav]")) return true;
  if (target.closest("[data-part-select-menu]")) return true;
  if (target.closest(".react-datepicker-popper")) return true;
  if (target.closest('[role="listbox"]')) return true;
  return false;
}

function getNavContainer(target: HTMLElement): HTMLElement | null {
  const table = target.closest("table");
  if (table && !table.hasAttribute("data-no-keyboard-nav")) return table;
  const grid = target.closest("[data-keyboard-grid]");
  if (grid instanceof HTMLElement && !grid.hasAttribute("data-no-keyboard-nav")) return grid;
  return null;
}

function getFocusableInCell(cell: Element | null): HTMLElement | null {
  if (!cell) return null;
  const input = cell.querySelector(NAVIGABLE_SELECTOR);
  if (input instanceof HTMLElement && isVisible(input)) return input;
  const btn = cell.querySelector('button[type="button"]:not([disabled])');
  if (
    btn instanceof HTMLElement &&
    isVisible(btn) &&
    !btn.closest("[data-part-select-menu]")
  ) {
    return btn;
  }
  return null;
}

function buildMatrixFromTable(table: HTMLElement): HTMLElement[][] {
  const matrix: HTMLElement[][] = [];
  table.querySelectorAll("tbody tr").forEach((tr) => {
    const row: HTMLElement[] = [];
    tr.querySelectorAll("td").forEach((td) => {
      const focusable = getFocusableInCell(td);
      if (focusable) row.push(focusable);
    });
    if (row.length > 0) matrix.push(row);
  });
  return matrix;
}

function buildMatrixFromGrid(grid: HTMLElement): HTMLElement[][] {
  const matrix: HTMLElement[][] = [];
  const rowEls = grid.querySelectorAll("[data-keyboard-row]");
  if (rowEls.length > 0) {
    rowEls.forEach((rowEl) => {
      const row: HTMLElement[] = [];
      rowEl.querySelectorAll("[data-keyboard-col]").forEach((colEl) => {
        const focusable = getFocusableInCell(colEl);
        if (focusable) row.push(focusable);
      });
      if (row.length > 0) matrix.push(row);
    });
    return matrix;
  }

  grid.querySelectorAll('[role="row"], .keyboard-nav-row').forEach((rowEl) => {
    const row: HTMLElement[] = [];
    rowEl.querySelectorAll('[role="cell"], .keyboard-nav-cell, td').forEach((colEl) => {
      const focusable = getFocusableInCell(colEl);
      if (focusable) row.push(focusable);
    });
    if (row.length > 0) matrix.push(row);
  });
  return matrix;
}

function buildNavMatrix(container: HTMLElement): HTMLElement[][] {
  if (container.tagName === "TABLE") return buildMatrixFromTable(container);
  return buildMatrixFromGrid(container);
}

function findPosition(matrix: HTMLElement[][], element: Element) {
  for (let r = 0; r < matrix.length; r += 1) {
    const c = matrix[r].indexOf(element as HTMLElement);
    if (c !== -1) return { row: r, col: c };
  }
  return null;
}

function isTextLikeInput(el: Element): boolean {
  if (!(el instanceof HTMLInputElement)) return false;
  const type = (el.type || "text").toLowerCase();
  return (
    type === "text" ||
    type === "search" ||
    type === "tel" ||
    type === "url" ||
    type === "email" ||
    type === "password" ||
    type === "number"
  );
}

function canMoveHorizontal(target: Element, key: string): boolean {
  if (!isTextLikeInput(target)) return true;
  if (!(target instanceof HTMLInputElement)) return true;
  const start = target.selectionStart ?? 0;
  const end = target.selectionEnd ?? 0;
  const len = target.value.length;
  if (key === "ArrowLeft") return start === 0 && end === 0;
  if (key === "ArrowRight") return start === len && end === len;
  return true;
}

function focusCell(element: HTMLElement | null) {
  if (!element) return;
  element.focus();
  if (element instanceof HTMLInputElement && isTextLikeInput(element)) {
    try {
      element.select();
    } catch {
      /* ignore */
    }
  }
}

/** Spreadsheet-style arrow navigation — same behavior as ERP. */
export function handleTableKeyboardNavigation(event: KeyboardEvent) {
  if (!ARROW_KEYS.has(event.key)) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;

  const target = event.target;
  if (shouldSkipNavigation(target)) return;
  if (!(target instanceof HTMLElement)) return;

  const container = getNavContainer(target);
  if (!container) return;

  const matrix = buildNavMatrix(container);
  const pos = findPosition(matrix, target);
  if (!pos) return;

  if (
    (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
    !canMoveHorizontal(target, event.key)
  ) {
    return;
  }

  let { row, col } = pos;
  if (event.key === "ArrowUp") row -= 1;
  else if (event.key === "ArrowDown") row += 1;
  else if (event.key === "ArrowLeft") col -= 1;
  else if (event.key === "ArrowRight") col += 1;

  if (row < 0 || row >= matrix.length) return;

  const targetRow = matrix[row];
  col = Math.max(0, Math.min(col, targetRow.length - 1));
  const next = targetRow[col];
  if (!next || next === target) return;

  event.preventDefault();
  focusCell(next);
}
