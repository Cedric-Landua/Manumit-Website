const card = document.querySelector('[data-syllable-demo]');
if (card) {
  const feedback = card.querySelector('[data-quiz-feedback]');
  card.querySelectorAll('input[name="specimen-answer"]').forEach(answer => answer.addEventListener('change', () => {
    if (feedback) feedback.textContent = answer.value === 'correct' ? 'Correct. Ephemeral means lasting for a very short time.' : 'Not quite. Try the definition above once more.';
  }));
}
const speakButton = document.querySelector('[data-speak-word]');
if (speakButton) speakButton.addEventListener('click', () => {
  const feedback = speakButton.parentElement.querySelector('[data-speech-feedback]');
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    if (feedback) feedback.textContent = 'Speech is not available in this browser.';
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(speakButton.dataset.speakWord);
  utterance.lang = 'en-US';
  utterance.onstart = () => { if (feedback) feedback.textContent = 'Playing pronunciation'; };
  utterance.onend = () => { if (feedback) feedback.textContent = 'Pronunciation complete'; };
  utterance.onerror = () => { if (feedback) feedback.textContent = 'Pronunciation could not be played.'; };
  if (feedback) feedback.textContent = 'Preparing pronunciation';
  window.speechSynthesis.speak(utterance);
});