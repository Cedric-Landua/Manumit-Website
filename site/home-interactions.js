(() => {
  const live = document.querySelector('#mm-live-text');
  const status = document.querySelector('#hero-live-status');
  const mirrorStatus = () => {
    if (!live || !status) return;
    const value = live.textContent.trim();
    const dot = status.querySelector('i');
    status.textContent = value || 'Checking';
    if (dot) status.prepend(dot);
    status.classList.toggle('is-online', /operational|online|healthy/i.test(value));
    status.classList.toggle('is-offline', /degraded|offline|unavailable/i.test(value));
  };
  if (live) { mirrorStatus(); new MutationObserver(mirrorStatus).observe(live, { childList: true, subtree: true, characterData: true }); }
  const mirrorMetric = (source, target) => {
    if (!source || !target) return;
    const update = () => { target.textContent = source.textContent.trim() || '—'; };
    update(); new MutationObserver(update).observe(source, { childList: true, subtree: true, characterData: true });
  };
  mirrorMetric(document.querySelector('#mm-up'), document.querySelector('#hero-uptime'));
  const regionSource = document.querySelector('#mm-regions');
  const regionTarget = document.querySelector('#hero-regions');
  if (regionSource && regionTarget) {
    const updateRegionCount = () => { regionTarget.textContent = String(regionSource.children.length || '—'); };
    updateRegionCount(); new MutationObserver(updateRegionCount).observe(regionSource, { childList: true, subtree: true });
  }
  document.querySelectorAll('[data-architecture-select]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-architecture-select]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelectorAll('.mm-layer[id^="mm-layer-"]').forEach(layer => layer.classList.toggle('is-selected', layer.id === button.getAttribute('aria-controls')));
    document.getElementById(button.getAttribute('aria-controls'))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  document.querySelectorAll('[data-split-demo]').forEach(button => button.addEventListener('click', () => {
    const list = button.parentElement.querySelector('[data-split-steps]');
    if (!list) return;
    list.hidden = !list.hidden;
    button.setAttribute('aria-expanded', String(!list.hidden));
    button.textContent = list.hidden ? 'Show a three-step example' : 'Hide the example';
  }));
  document.querySelectorAll('[data-speak-word]').forEach(button => button.addEventListener('click', () => {
    const feedback = button.parentElement.querySelector('[data-speech-feedback]');
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      if (feedback) feedback.textContent = 'Speech is not available in this browser.';
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(button.dataset.speakWord);
    utterance.lang = 'en-US';
    utterance.onerror = () => { if (feedback) feedback.textContent = 'Pronunciation could not be played.'; };
    utterance.onstart = () => { if (feedback) feedback.textContent = 'Playing pronunciation'; };
    utterance.onend = () => { if (feedback) feedback.textContent = 'Pronunciation complete'; };
    if (feedback) feedback.textContent = 'Preparing pronunciation';
    window.speechSynthesis.speak(utterance);
  }));
})();