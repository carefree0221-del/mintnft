importScripts("https://binaries.soliditylang.org/bin/soljson-v0.8.24+commit.e11b9ed9.js");

const compileStandard = Module.cwrap("solidity_compile", "string", [
  "string",
  "number",
  "number",
]);

self.onmessage = (event) => {
  try {
    const output = compileStandard(event.data, 0, 0);
    self.postMessage({ ok: true, output });
  } catch (error) {
    self.postMessage({ ok: false, error: error.message });
  }
};
