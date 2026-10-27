// Reuse the full screen-flow and text-contrast checks in the light palette.
process.env.LEDGER_UI_THEME='light';
require('./test-dark-contrast.cjs');
