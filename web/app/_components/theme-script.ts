// Shared with the Blume docs under /docs: same origin, same key, same `data-theme` on <html>.
// Blume stores only "light" or "dark"; no value means follow the system.
export const THEME_KEY = "blume-theme";

/** Runs before paint (inlined in <head>) so a stored theme never flashes the wrong colors. */
export const THEME_SCRIPT = `(()=>{try{const t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}})()`;
