const root = document.getElementById('lan');
const say = root.querySelector('.say');
const shared = document.getElementById('shared');
let count = 0;

root.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const row = button.parentElement, name = row.querySelector('b').textContent, status = row.querySelector('span');
  button.hidden = true;
  status.hidden = false;
  status.textContent = 'copying…';
  row.classList.add('busy');
  say.textContent = `${name} asks the network for dataset.zip. Computer A has it.`;
  setTimeout(() => {
    row.classList.replace('busy', 'has');
    status.textContent = 'copy checked';
    shared.textContent = ++count;
    say.textContent = count < 3
      ? `${name} got it straight from Computer A, and checked it arrived undamaged.`
      : 'Four computers have the file. The internet was needed once.';
  }, 950);
});
