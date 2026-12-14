'use strict';
// $(selector): the one query helper of the page layers (shell, apps). Headless files never call it; a test with a fake page supplies `document`.
const $=s=>document.querySelector(s);
