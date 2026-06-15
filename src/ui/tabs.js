// Wires the three tab groups (root, dictionary, diagnostic) and the diagnostic
// copy buttons. Each group toggles an `is-active` class on its buttons and the
// matching panels.

function setupGroup(buttonSelector, datasetKey) {
  const buttons = Array.from(document.querySelectorAll(buttonSelector));
  if (!buttons.length) return;
  const targets = buttons.map((b) => document.getElementById(b.dataset[datasetKey]));

  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("is-active"));
      targets.forEach((panel) => panel && panel.classList.remove("is-active"));
      button.classList.add("is-active");
      if (targets[index]) targets[index].classList.add("is-active");
    });
  });
}

function setupCopyButtons() {
  const buttons = document.querySelectorAll(".diagnostic-copy-button");
  for (const button of buttons) {
    button.addEventListener("click", async () => {
      const target = document.getElementById(button.dataset.copyTarget);
      const text = target ? target.dataset.json || "" : "";
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand("copy");
        selection.removeAllRanges();
      }
      const original = button.textContent;
      button.textContent = "Copiado";
      setTimeout(() => {
        button.textContent = original;
      }, 900);
    });
  }
}

export function setupTabs() {
  setupGroup(".panel-tab-button", "rootTarget");
  setupGroup(".dictionary-tab-button", "dictionaryTarget");
  setupGroup(".diagnostic-tab-button", "diagnosticTarget");
  setupCopyButtons();
}
