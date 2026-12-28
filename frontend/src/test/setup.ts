import * as matchers from "@testing-library/jest-dom/matchers";

// Uses the global expect rather than "@testing-library/jest-dom/vitest", which
// on Windows loads a second copy of Vitest when run from a lowercase "c:\" path.
expect.extend(matchers);

// jsdom does not have these yet.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
