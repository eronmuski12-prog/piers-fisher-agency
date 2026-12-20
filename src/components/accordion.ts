import type { FaqItem } from "../types";
import { escapeHtml, qsa } from "../utils/dom";

export function renderAccordionHtml(items: readonly FaqItem[], prefix = "acc"): string {
  return `<div class="accordion" data-accordion>
    ${items
      .map(
        (item, index) => `
      <div class="accordion-item">
        <h3 class="accordion-heading">
          <button
            type="button"
            class="accordion-trigger"
            id="${prefix}-btn-${index}"
            aria-expanded="${index === 0 ? "true" : "false"}"
            aria-controls="${prefix}-panel-${index}"
            data-accordion-trigger
          >
            <span>${escapeHtml(item.question)}</span>
            <span class="accordion-icon" aria-hidden="true"></span>
          </button>
        </h3>
        <div
          id="${prefix}-panel-${index}"
          class="accordion-panel${index === 0 ? " is-open" : ""}"
          role="region"
          aria-labelledby="${prefix}-btn-${index}"
          ${index === 0 ? "" : "hidden"}
        >
          <p>${escapeHtml(item.answer)}</p>
        </div>
      </div>`,
      )
      .join("")}
  </div>`;
}

export function initAccordions(root: ParentNode = document): void {
  const containers = qsa<HTMLElement>("[data-accordion]", root);
  containers.forEach((container) => {
    const triggers = qsa<HTMLButtonElement>("[data-accordion-trigger]", container);
    triggers.forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const panelId = trigger.getAttribute("aria-controls");
        const panel = panelId ? document.getElementById(panelId) : null;
        const expanded = trigger.getAttribute("aria-expanded") === "true";

        triggers.forEach((other) => {
          const otherId = other.getAttribute("aria-controls");
          const otherPanel = otherId ? document.getElementById(otherId) : null;
          other.setAttribute("aria-expanded", "false");
          if (otherPanel) {
            otherPanel.classList.remove("is-open");
            otherPanel.hidden = true;
          }
        });

        if (!expanded && panel) {
          trigger.setAttribute("aria-expanded", "true");
          panel.hidden = false;
          window.requestAnimationFrame(() => panel.classList.add("is-open"));
        }
      });
    });
  });
}
