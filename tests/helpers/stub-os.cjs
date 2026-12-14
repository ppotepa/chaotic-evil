'use strict';
// A stand-in for the shell's OS in tests that draw a dialog into their own fake document and only read the markup:
// open() returns what draw() built, nothing else happens.
function stubOS() {
  return {
    notify: Object.assign(() => true, { clear() {}, place() {}, pending: () => [] }),
    dialog: { open: (kind, o = {}) => (o.draw ? o.draw() : null), close() { return true; }, isOpen: () => false }
  };
}
module.exports = { stubOS };
