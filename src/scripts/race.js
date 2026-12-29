const root = document.getElementById('race');
const button = root.querySelector('button');
const FASTEST = 500; // ms for the quickest lane to go there and back
let running = [];

const stop = () => {
  running.forEach((a) => a.cancel());
  running = [];
  button.setAttribute('aria-pressed', 'false');
  button.textContent = 'Send messages';
};

button.addEventListener('click', () => {
  if (running.length) return stop();
  running = [...root.querySelectorAll('li')].map((li) =>
    li.querySelector('em').animate(
      [{ transform: 'none' }, { transform: 'translateX(100%)' }, { transform: 'none' }],
      { duration: FASTEST * li.dataset.slower, iterations: Infinity },
    ),
  );
  button.setAttribute('aria-pressed', 'true');
  button.textContent = 'Stop';
});

// Don't animate what nobody can see.
new IntersectionObserver(([e]) => { if (!e.isIntersecting && running.length) stop(); }).observe(root);
