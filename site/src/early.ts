// Loaded in <head> on pages that name keys, before anything draws: marks the computer so the stylesheet shows
// "⌥ Option" or "Alt" (site/src/keys.ts) with no change when site.js runs. Keep it tiny.
import { markComputer } from './keys.ts';

markComputer();
