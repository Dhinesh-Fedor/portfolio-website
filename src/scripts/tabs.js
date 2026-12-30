// On a phone a card has room for only some of its part. The rest waits behind tabs on the same card,
// so there is one card for each part, and nothing to scroll. A .leaf with no data-tab always shows.
export const small = matchMedia('(max-width: 820px)'); // the same line as in global.css
const cards = [...document.querySelectorAll('main .band, #projects .band')];
const study = document.getElementById('education').firstElementChild, record = document.getElementById('skills').firstElementChild;
const studied = [...study.children];

const leavesOf = (card) => [...card.querySelectorAll('.leaf[data-tab]')];
const show = (card, name) => {
  for (const leaf of leavesOf(card)) leaf.classList.toggle('waiting', leaf.dataset.tab !== name);
  for (const tab of card.querySelectorAll('.tabs button')) tab.setAttribute('aria-pressed', tab.textContent === name);
};
export const firstTab = (card) => { const leaf = leavesOf(card)[0]; if (leaf) show(card, leaf.dataset.tab); };

// A phone has no Study card of its own: what I studied is the first thing On paper.
export const arrange = () => { if (small.matches) record.prepend(...studied); else study.append(...studied); };
arrange();

const build = (then) => {
  for (const card of cards) {
    card.querySelector('.tabs')?.remove();
    const names = new Set(leavesOf(card).map((leaf) => leaf.dataset.tab));
    if (names.size < 2) continue;
    const row = document.createElement('div');
    row.className = 'tabs';
    for (const name of names) {
      const tab = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
      tab.addEventListener('click', () => { show(card, name); then(card); });
      row.append(tab);
    }
    card.prepend(row);
    firstTab(card);
  }
};
export const onTab = (then) => {
  build(then);
  small.addEventListener('change', () => { arrange(); build(then); }); // turning a tablet moves Study, and its tab with it
};
