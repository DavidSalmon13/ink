// Jest manual mock for expo-crypto (auto-used by jest for this npm package). The native randomUUID is
// unavailable under the jest-expo preset, so forms that mint a device UUID on open — the appointment editor,
// the client form, the quote sheet — get a deterministic, unique RFC-4122-shaped stand-in in tests.
let counter = 0;

function randomUUID() {
  counter += 1;
  const tail = String(counter).padStart(12, '0');
  return `00000000-0000-4000-8000-${tail}`;
}

module.exports = { randomUUID };
