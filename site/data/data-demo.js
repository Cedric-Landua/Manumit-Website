const descriptions = {
  device: 'Without account sync, app content remains in local storage on that device or browser.',
  hash: 'The password is hashed with SHA-256 on your device before it is sent for account sign-in.',
  sync: 'When you choose account sync, the service stores account details and the product data described below.'
};
document.querySelectorAll('[data-flow-step]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-flow-step]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  const detail = document.querySelector('#data-flow-detail');
  if (detail) detail.textContent = descriptions[button.dataset.flowStep];
}));
const input = document.querySelector('#hash-sample');
if (input) {
  const output = document.querySelector('#hash-output');
  const state = document.querySelector('#hash-state');
  let revision = 0;
  input.addEventListener('input', async () => {
    const current = ++revision;
    if (!input.value) { output.textContent = 'Enter text to see its 64-character hash.'; state.textContent = 'Waiting for sample text'; return; }
    if (!globalThis.crypto?.subtle) { state.textContent = 'Web Crypto requires a secure connection.'; return; }
    state.textContent = 'Hashing on this device…';
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.value));
      if (current !== revision) return;
      output.textContent = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      state.textContent = 'SHA-256 complete. Nothing was sent or saved.';
    } catch { if (current === revision) state.textContent = 'Hashing is unavailable in this browser.'; }
  });
}