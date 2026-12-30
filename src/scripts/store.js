import { strike } from './storm.js';

const page = document.documentElement;
const root = document.getElementById('store');
const find = (s) => root.querySelector(s);
const [form, input, reply, crash] = ['form', '#cmd', '.reply', '.crash'].map(find);
const run = find('[type=submit]');

const LIMIT = 5; // lines on show; the log is compacted so it never grows
const memory = new Map();
let log = [];
let down = false;

const show = (list, rows, empty) =>
  find(list).replaceChildren(
    ...(rows.length ? rows : [empty]).map((text) => Object.assign(document.createElement('li'), { textContent: text })),
  );
const render = () => {
  show('.mem', [...memory].map(([k, v]) => `${k}: ${v}`), down ? 'gone' : 'empty');
  show('.log', log, 'empty');
};

const write = (line) => {
  log.push(line);
  if (log.length > LIMIT) log = [...memory].map(([k, v]) => `SET ${k} ${v}`);
};

const execute = (line) => {
  const [name = '', key, ...rest] = line.trim().split(/\s+/);
  const value = rest.join(' ');
  switch (name.toUpperCase()) {
    case 'SET':
      if (!key || !value) return 'SET needs a key and a value.';
      if (!memory.has(key) && memory.size >= LIMIT) return 'This toy only holds five keys. DEL one first.';
      memory.set(key, value);
      write(`SET ${key} ${value}`);
      return 'OK';
    case 'GET':
      if (!key) return 'GET needs a key.';
      return memory.has(key) ? memory.get(key) : '(nil)';
    case 'DEL':
      if (!key) return 'DEL needs a key.';
      if (!memory.delete(key)) return '0 keys deleted';
      write(`DEL ${key}`);
      return '1 key deleted';
    default:
      return 'I only know SET, GET and DEL.';
  }
};

form.addEventListener('submit', (e) => {
  e.preventDefault();
  reply.textContent = execute(input.value);
  render();
});

crash.addEventListener('click', () => {
  down = !down;
  if (down) {
    memory.clear();
    strike('near', page.classList.contains('raining')); // the power goes, and takes the lamps with it
    reply.textContent = 'Memory is gone. The log isn’t.';
  } else {
    for (const line of log) {
      const [name, key, ...rest] = line.split(' ');
      if (name === 'SET') memory.set(key, rest.join(' '));
      else memory.delete(key);
    }
    reply.textContent = 'Replayed the log. Everything is back.';
  }
  run.disabled = down;
  crash.textContent = down ? 'Restart' : 'Crash it';
  root.classList.toggle('down', down);
  page.classList.toggle('power-cut', down);
  render();
});

execute('SET name fedoraa');
execute('SET sky clear');
render();
