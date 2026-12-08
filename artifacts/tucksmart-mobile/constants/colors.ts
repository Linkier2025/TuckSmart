/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#171c1a',
    tint: '#159b65',

    // Core surfaces
    background: '#f6f8f7',
    foreground: '#171c1a',

    // Cards / elevated surfaces
    card: '#ffffff',
    cardForeground: '#171c1a',

    // Primary action color (buttons, links, active states)
    primary: '#159b65',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#eaf5ef',
    secondaryForeground: '#116b47',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#edf3ef',
    mutedForeground: '#77817d',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#fbedce',
    accentForeground: '#6b4818',

    // Destructive actions (delete, error states)
    destructive: '#da4038',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#e5ece8',
    input: '#e5ece8',
  },

  dark: {
    text: '#e5efe8',
    tint: '#70c898',
    background: '#10221a',
    foreground: '#e5efe8',
    card: '#173025',
    cardForeground: '#e5efe8',
    primary: '#70c898',
    primaryForeground: '#10221a',
    secondary: '#244333',
    secondaryForeground: '#d3e7d9',
    muted: '#1b3427',
    mutedForeground: '#a3b8aa',
    accent: '#44371e',
    accentForeground: '#f4d38f',
    destructive: '#ec766d',
    destructiveForeground: '#10221a',
    border: '#31523f',
    input: '#31523f',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 18,
};

export default colors;
