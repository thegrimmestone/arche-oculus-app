// Preset themes for Arche Oculus — one for every main color, all dark mode.
// Every theme keeps the same dark backgrounds, text and borders; only the
// UI accent changes (topbar title, primary buttons, active nav highlights,
// progress bars, checkboxes). Rarity colors and trait colors are FIXED and
// never change with the theme — see the --rarity-* variables in style.css
// and TRAIT_COLORS in ui.js.
//
// Black (gothic) is the default theme: a muted gray accent (#969ca4,
// the original silver darkened 15%) on the same dark backgrounds.
// Yellow uses the original gold #f8c938.

export const THEMES = [
  { id: 'red',    name: 'Almandine',   accent: '#ff5c5c' },
  { id: 'orange', name: 'Rutile',      accent: '#d98739' },
  { id: 'yellow', name: 'Xantic',      accent: '#f8c938' },
  { id: 'green',  name: 'Malachite',   accent: '#00e676' },
  { id: 'cyan',   name: 'Apatite',     accent: '#31BD8E' },
  { id: 'blue',   name: 'Cerulean',    accent: '#60a5fa' },
  { id: 'indigo', name: 'Iolite',      accent: '#7076f5' },
  { id: 'purple', name: 'Amethyst',    accent: '#dd61ff' },
  { id: 'pink',   name: 'Rose Quartz', accent: '#f472b6' },
  // Monochrome themes — still dark mode, only the highlights change.
  // Black uses a muted gray accent #969ca4 (the original silver #b0b8c1
  // darkened 15%, so the gothic highlights sit darker; never near-black,
  // which would be invisible on the dark backgrounds); White uses white
  // highlights.
  // `icon` is the swatch dot color in the Settings picker: for Black and
  // White it is the namesake color (black / white), NOT the accent, so
  // the Black dot reads as black and the White dot reads as white.
  { id: 'black',  name: 'Obsidian', accent: '#969ca4', icon: '#000000' },
  { id: 'white',  name: 'Pearl',    accent: '#f5f5f5', icon: '#ffffff' },
];

export const DEFAULT_THEME_ID = 'black';

export function getThemeById(id) {
  return THEMES.find((t) => t.id === id)
    || THEMES.find((t) => t.id === DEFAULT_THEME_ID);
}

// Apply a theme by setting data-theme on <html>. The CSS rules in
// style.css ([data-theme="red"] { --accent: ...; }) do the rest — only the
// UI accent variable changes; backgrounds, text, rarity colors and trait
// colors stay fixed. Returns the applied theme (unknown ids fall back to
// the default Black theme).
export function applyTheme(id) {
  const theme = getThemeById(id);
  document.documentElement.setAttribute('data-theme', theme.id);
  return theme;
}
