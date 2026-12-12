// Input: full mouse play plus keyboard — 1-9 play a card, Space/E ends
// the turn, M map, D deck, Esc closes overlays, P pause, F flask hint.

export function bindInput(handlers) {
  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el) return;
    handlers.onAction(el.dataset.action, el.dataset, event);
  });
  document.addEventListener('keydown', (event) => {
    const key = event.key;
    if (event.target && event.target.tagName === 'INPUT') {
      if (key === 'Enter') handlers.onSeedSubmit();
      return;
    }
    if (key >= '1' && key <= '9') handlers.onCardKey(Number(key) - 1);
    else if (key === ' ' || key === 'e' || key === 'E' || key === 'Enter') {
      event.preventDefault();
      handlers.onEndTurn();
    } else if (key === 'm' || key === 'M') handlers.onToggleMap();
    else if (key === 'd' || key === 'D') handlers.onToggleDeck();
    else if (key === 'Escape') handlers.onEscape();
    else if (key === 'p' || key === 'P') handlers.onPause();
  });
}
