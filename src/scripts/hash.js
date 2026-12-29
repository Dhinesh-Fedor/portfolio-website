const root = document.getElementById('hash');
const input = root.querySelector('input');
const hex = root.querySelector('.hex');
const cells = root.querySelectorAll('.grid i');
let latest = 0;

const update = async () => {
  // Browsers only offer crypto on https and localhost.
  if (!globalThis.crypto?.subtle) {
    hex.textContent = 'Your browser needs a secure (https) connection to run this one.';
    return;
  }
  const turn = ++latest;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.value)));
  if (turn !== latest) return;
  hex.textContent = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  bytes.forEach((b, i) => { cells[i].style.opacity = 0.06 + (b / 255) * 0.94; });
};

input.addEventListener('input', update);
update();
