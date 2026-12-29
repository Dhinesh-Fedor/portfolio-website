// Each project sits beside a question about being human.
// `demo` names the component in src/components/demos that goes with it.
const repo = (name) => `https://github.com/Dhinesh-Fedor/${name}`;

export const pairs = [
  {
    demo: 'elf',
    question: 'What actually happens when a program runs?',
    name: 'TinyELF',
    tech: 'C, Linux, x86-64',
    text: 'A small loader that does a job the operating system normally does for you. It checks an executable, maps it into memory, builds its starting stack and jumps in. It runs static, non-PIE programs, including C programs linked with glibc.',
    href: repo('TinyELF'),
    wonder: 'How much of who I am is shaped by my experiences?',
    thought:
      'A program starts with everything already placed for it: its code, its data, its arguments. I wonder how much of me was already set up before I started choosing things.',
  },
  {
    demo: 'race',
    question: 'What makes one system faster than another?',
    name: 'Low-Latency IPC',
    tech: 'C++, POSIX, shared memory',
    text: 'Two processes passing the same messages in different ways, measured carefully. The ring buffer in shared memory averaged about 2.05 million round trips a second, with a median of 424 ns.',
    href: repo('Low-Latency-IPC'),
    wonder: 'What makes someone feel understood?',
    thought:
      'Between two processes, I can check that every message arrived exactly as it was sent. Between two people, I can hear every word and still not be sure what was meant.',
  },
  {
    demo: 'store',
    question: 'How does a database remember?',
    name: 'Key-Value Store',
    tech: 'C++, TCP, epoll',
    text: 'A small, Redis-inspired database. It serves many clients at once, speaks RESP2 so redis-cli can talk to it, stores strings, hashes and sets, lets keys expire, and recovers after a crash.',
    href: repo('Key-Value-Store'),
    wonder: 'Why do certain memories stay with us?',
    thought:
      'My database keeps what it’s told to keep. I never chose which of my own memories would last, and I don’t know what decides.',
  },
  {
    demo: 'hash',
    question: 'How do machines share with nobody in charge?',
    name: 'LAN Artifact Cache',
    tech: 'Go, UDP, TCP, SHA-256',
    text: 'Computers on the same network find each other and share files directly. Each file is stored under the hash of its contents, so duplicates disappear and a damaged copy gives itself away.',
    href: repo('LAN-Artifact-Cache'),
    wonder: 'What makes two people emotionally connected?',
    thought:
      'These machines find each other by announcing that they’re there and listening for others. I’m comfortable alone, and I’m still curious what that looks like between people.',
  },
];
