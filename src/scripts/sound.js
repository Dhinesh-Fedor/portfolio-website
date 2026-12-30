// Browsers keep a page silent until the visitor presses something, unless they have allowed sound for the site.
let heard = false;
export const soundWorks = () => { heard = true; };
export const allowed = () => heard
  || navigator.userActivation?.hasBeenActive !== false
  || navigator.getAutoplayPolicy?.('audiocontext') === 'allowed';
