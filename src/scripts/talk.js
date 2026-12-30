// The two switches have opinions about being switched. What they say, in order.
const talk = (button, bubble, lines) => {
  const turn = { on: 0, off: 0 };
  let hush;
  button.addEventListener('click', () => setTimeout(() => {
    const now = button.getAttribute('aria-checked') === 'true' ? 'on' : 'off'; // once it has really switched
    bubble.textContent = lines[now][turn[now]++ % lines[now].length];
    bubble.classList.add('on');
    clearTimeout(hush);
    hush = setTimeout(() => bubble.classList.remove('on'), 2800);
  }));
};
const $ = (id) => document.getElementById(id);

// The cloud, told to stop raining or carry on.
talk($('rainFloat'), $('cloudSays'), {
  off: ['Fine. I’ll hold it in.', 'Again? I was mid-drop.', 'Please don’t make me laugh.', 'I’m a cloud. This is my whole job.'],
  on: ['Ahhh. Finally.', 'Thank you. That was getting close.', 'Oh good. My eyes were watering.', 'Make up your mind. I’m a cloud, not a tap.'],
});
// The moon, woken for the evening or on shift at midnight.
talk($('theme'), $('moonSays'), {
  on: ['Evening already? Five more minutes.', 'I only just got up.', 'Who left the sun on?', 'Too bright. And I’m the moon.'],
  off: ['My shift. Let’s go.', 'Much better. I work nights.', 'Look at me glow. None of it’s mine.', 'Midnight is my good side.'],
});
