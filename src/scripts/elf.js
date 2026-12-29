const root = document.getElementById('elf');
const button = root.querySelector('button');
const say = root.querySelector('.say');

const steps = [
  ['Read the header. Is this really a 64-bit Linux program?', 'Map it'],
  ['Map the segments. Code and data go to the addresses the file asks for.', 'Clear the BSS'],
  ['Fill the BSS with zeros, so empty variables really are empty.', 'Build the stack'],
  ['Build the stack: the arguments and environment the program expects to find.', 'Jump in'],
  ['Jump to the entry point. The program is running.', 'Load it again'],
];

let step = 5;
button.addEventListener('click', () => {
  step = (step % 5) + 1;
  root.dataset.step = step;
  [say.textContent, button.textContent] = steps[step - 1];
  for (const li of root.querySelectorAll('li')) li.classList.toggle('off', +li.dataset.at > step);
});
