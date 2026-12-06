(() => {
  const proof = document.querySelector('#proof');
  if (!proof) return;
  const origin = location.origin;
  const resources = performance.getEntriesByType('resource');
  const external = resources.filter((entry) => !entry.name.startsWith(origin)).length;
  proof.textContent = `This page made ${resources.length + 1} requests. ${external} went to other domains.`;
})();
