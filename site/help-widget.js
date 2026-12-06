// SITE-ONLY shared Need help menu. Separate from the in-app support screen.
(function () {
  var FE = window.FE;

  function option(href, label) {
    return FE.el('a', { class: 'help-option', href: href },
      '<span>' + label + '</span><span class="help-option-arrow" aria-hidden="true">&gt;</span>');
  }

  function buildWidget() {
    var widget = FE.el('div', { class: 'help-widget', id: 'helpWidget' });
    var panel = FE.el('div', { id: 'helpPanel', class: 'help-panel glass-chrome', role: 'dialog', 'aria-label': 'Help and policies' });
    var header = FE.el('div', { class: 'help-panel-header' },
      '<h2 class="help-panel-title">Help and policies</h2>' +
      '<button type="button" class="help-close" id="helpClose" aria-label="Close help menu">Close</button>');
    var trigger = FE.el('button', { type: 'button', class: 'help-trigger glass-chrome', id: 'helpTrigger', 'aria-expanded': 'false', 'aria-controls': 'helpPanel' }, 'Need help?');
    var close = header.querySelector('#helpClose');

    panel.appendChild(header);
    panel.appendChild(option('/help/', 'Tickets'));
    panel.appendChild(option('mailto:hello@manumit.studio', 'Contact'));
    panel.appendChild(option('/policies/', 'Policies'));
    panel.appendChild(option('/data/', 'Data and account'));
    widget.appendChild(panel);
    widget.appendChild(trigger);

    function setOpen(open) {
      widget.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    trigger.addEventListener('click', function () { setOpen(!widget.classList.contains('is-open')); });
    close.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('click', function (event) { if (!widget.contains(event.target)) setOpen(false); });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') setOpen(false); });
    document.body.appendChild(widget);
  }

  FE.onReady(buildWidget);
})();
