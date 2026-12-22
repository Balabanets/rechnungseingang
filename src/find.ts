/** Suche im Fehlerlexikon: alle Wörter müssen vorkommen */
const input = document.querySelector<HTMLInputElement>('#find')!;
const items = [...document.querySelectorAll<HTMLElement>('[data-find]')];
const run = () => {
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  for (const li of items) li.hidden = !words.every((w) => li.dataset.find!.includes(w));
  for (const g of document.querySelectorAll<HTMLElement>('.group')) g.hidden = !g.querySelector('[data-find]:not([hidden])');
  document.querySelector<HTMLElement>('#none')!.hidden = items.some((li) => !li.hidden);
};
input.addEventListener('input', run);
input.value = new URLSearchParams(location.search).get('q') ?? input.value;
run();
