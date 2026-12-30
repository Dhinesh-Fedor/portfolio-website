// Each project sits beside a question about being human.
// `demo` names the component in src/components/demos that goes with it.
const repo = (name) => `https://github.com/Dhinesh-Fedor/${name}`;

export const pairs = [
  {
    demo: 'elf',
    invite: 'Load one',
    question: 'What actually happens when a program runs?',
    name: 'TinyELF',
    tech: 'C, Linux, x86-64',
    proof: 'Runs C programs linked with glibc, arguments and all',
    text: 'It does the job the operating system normally does: maps a static program into memory, builds its starting stack and jumps in.',
    href: repo('TinyELF'),
    broke: 'My first version gave a program nothing but its own name. An ordinary C program needs more than that to begin: its arguments, its environment, a few facts about the machine. Once I built all of it, C programs ran.',
    wonder: 'How much of who I am is shaped by my experiences?',
    thought:
      'A program starts with everything already placed for it: its code, its data, its arguments. I wonder how much of me was already set up before I started choosing things, and whether the choosing was set up too.',
  },
  {
    demo: 'race',
    invite: 'Race them',
    question: 'What makes one system faster than another?',
    name: 'Low-Latency IPC',
    tech: 'C++, POSIX, shared memory',
    proof: '2.05 million messages answered a second, 424 ns median',
    text: 'Two programs on the same computer can’t see each other’s memory, so they need a way to pass messages. This one is an experiment. I took three known ways, a socket, shared memory with a lock, and a lock-free ring buffer, and timed them doing the same job. For small messages, the ring was more than 7 times faster than the socket. With big ones, most of that lead was gone.',
    href: repo('Low-Latency-IPC'),
    broke: 'The ring was slow, and the reason was mine: it copied one byte at a time. Copying in blocks made 64 KiB messages 13.9 times faster. The speed has a price, though. Polling keeps about two CPU cores busy.',
    wonder: 'What makes someone feel understood?',
    thought:
      'Between two processes, I can check that every message arrived exactly as it was sent. Between two people, I can hear every word and still not be sure what was meant.',
  },
  {
    demo: 'store',
    invite: 'Crash it',
    question: 'How does a database remember?',
    name: 'Key-Value Store',
    tech: 'C++, TCP, epoll',
    proof: 'Killed on purpose in its tests, and the data comes back',
    text: 'A small database inspired by Redis. It answers from memory, keeps a log for when it crashes, and redis-cli can talk to it.',
    href: repo('Key-Value-Store'),
    broke: 'The log used to say “expire in 60 seconds”. After a crash, the countdown began again, so keys outlived their time. Now it writes down the moment itself. Time spent switched off still counts.',
    wonder: 'Why do certain memories stay with us?',
    thought:
      'My database keeps what it’s told to keep. I never chose which of my own memories would last. Maybe they aren’t the ones that mattered most. Maybe they matter because they stayed.',
  },
  {
    demo: 'lan',
    invite: 'Share one',
    question: 'Why download a file again if the next computer has it?',
    name: 'LAN Artifact Cache',
    tech: 'Go, UDP, TCP, SHA-256',
    proof: 'No central server, every copy checked with SHA-256',
    text: 'It lets computers on the same network share files directly. Say thirty people in a lab need the same big file: one computer adds it, and the rest copy it from there instead of the internet. Every copy is checked, so nobody gets a damaged one.',
    href: repo('LAN-Artifact-Cache'),
    broke: 'It trusted whatever a peer asked for. A made-up name like “../../file” could have pointed outside the cache. Now it answers only to real SHA-256 hashes.',
    wonder: 'What connects two things that can’t see inside each other?',
    thought:
      'These machines never see inside each other. One says it’s there, another hears it, and that’s enough to begin. Maybe every connection starts as small as that: I’m here.',
  },
];
