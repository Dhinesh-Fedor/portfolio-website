const root = document.getElementById('hobbies');
const button = root.querySelector('button');
const says = root.querySelector('p');
const options = [...root.querySelectorAll('li')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let chosen = -1;

const light = (n) => options.forEach((li, i) => li.classList.toggle('on', i === n));

button.addEventListener('click', () => {
  // Never the same one twice in a row.
  const target = (Math.max(chosen, 0) + 1 + Math.floor(Math.random() * (options.length - 1))) % options.length;
  const total = calm.matches ? 0 : options.length * 3;
  let left = total;
  button.disabled = true;
  says.textContent = 'Thinking about it…';
  const tick = () => {
    light((target + options.length * 3 - left) % options.length);
    if (left-- > 0) return setTimeout(tick, 60 + (total - left) * 12);
    chosen = target;
    says.textContent = options[target].dataset.verdict;
    button.disabled = false;
    button.textContent = 'Pick again';
  };
  tick();
});
