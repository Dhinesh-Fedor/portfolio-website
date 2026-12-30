// Where a file from public/ lives, whichever folder the site is served from.
export const asset = (path) => import.meta.env.BASE_URL.replace(/\/?$/, '/') + path;
