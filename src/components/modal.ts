export interface ModalController {
  open(title: string, bodyHtml: string, onMount?: (bodyEl: HTMLElement) => void): void;
  close(): void;
}

export function createModal(id = "pf-modal"): ModalController {
  const existing = document.getElementById(id);
  if (existing) {
    existing.remove();
  }

  const backdrop = document.createElement("div");
  backdrop.id = id;
  backdrop.className = "modal-backdrop";
  backdrop.hidden = true;
  backdrop.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
      <div class="modal-header">
        <h2 id="${id}-title" class="modal-title" data-modal-title></h2>
        <button type="button" class="modal-close" data-modal-close aria-label="Close dialog">&times;</button>
      </div>
      <div class="modal-body" data-modal-body></div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const titleEl = backdrop.querySelector<HTMLElement>("[data-modal-title]");
  const bodyEl = backdrop.querySelector<HTMLElement>("[data-modal-body]");
  const closeBtn = backdrop.querySelector<HTMLButtonElement>("[data-modal-close]");
  let lastTrigger: HTMLElement | null = null;

  const close = (): void => {
    if (backdrop.hidden) {
      return;
    }
    backdrop.classList.remove("is-open");
    document.body.classList.remove("nav-locked");
    window.setTimeout(() => {
      backdrop.hidden = true;
      lastTrigger?.focus();
    }, 180);
  };

  const open = (title: string, bodyHtml: string, onMount?: (el: HTMLElement) => void): void => {
    lastTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (titleEl) {
      titleEl.textContent = title;
    }
    if (bodyEl) {
      bodyEl.innerHTML = bodyHtml;
      onMount?.(bodyEl);
    }
    backdrop.hidden = false;
    document.body.classList.add("nav-locked");
    window.requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      closeBtn?.focus();
    });
  };

  closeBtn?.addEventListener("click", close);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !backdrop.hidden) {
      close();
    }
  });

  return { open, close };
}
