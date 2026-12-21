// Opening show of the pop-up panels: while a fresh panel has the class "enter" its contents line up one
// after another. The class goes away again, so redrawing a panel (after a claim) does not replay it.
export function initPanelFx() {
  new MutationObserver((changes) => {
    for (const change of changes) {
      for (const el of change.addedNodes) {
        if (!el.classList?.contains('panel-wrap')) continue;
        el.classList.add('enter');
        dispatchEvent(new Event('panelopen')); // game.js plays a sound
        setTimeout(() => el.classList.remove('enter'), 1300);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}
