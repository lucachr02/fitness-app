// iOS-Tastatur: Solange ein Eingabefeld aktiv ist, verschiebt iOS den sichtbaren
// Bereich. Unten fixierte Leisten "schwimmen" dann mitten über den Inhalt.
// Lösung: Beim Tippen die Tab-Leiste ausblenden und den Pausentimer oben an den
// sichtbaren Bereich heften (über die visualViewport-API).
const html = document.documentElement;
const body = () => document.body;
let blurTimer = null;

const isTextField = (el) =>
  el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' ||
    (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'file'].includes(el.type)));

function update() {
  const vv = window.visualViewport;
  if (!vv) return;
  html.style.setProperty('--vv-top', `${Math.max(0, vv.offsetTop)}px`);
  const kb = window.innerHeight - vv.height > 120;
  body().classList.toggle('kb', kb || body().classList.contains('typing'));
}

document.addEventListener('focusin', (e) => {
  if (!isTextField(e.target)) return;
  clearTimeout(blurTimer);
  body().classList.add('typing', 'kb');
  update();
  // Feld nicht unter dem oben angehefteten Pausentimer verstecken
  setTimeout(() => {
    const bar = document.getElementById('rest-bar');
    if (!bar || bar.hidden || document.activeElement !== e.target) return;
    const barBottom = bar.getBoundingClientRect().bottom;
    const top = e.target.getBoundingClientRect().top;
    if (top < barBottom + 8) window.scrollBy({ top: top - barBottom - 16, behavior: 'smooth' });
  }, 350);
});

document.addEventListener('focusout', (e) => {
  if (!isTextField(e.target)) return;
  // kurz warten: beim Wechsel ins nächste Feld bleibt die Tastatur offen
  clearTimeout(blurTimer);
  blurTimer = setTimeout(() => {
    if (isTextField(document.activeElement)) return;
    body().classList.remove('typing');
    update();
    body().classList.remove('kb');
    html.style.setProperty('--vv-top', '0px');
  }, 120);
});

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', update);
  window.visualViewport.addEventListener('scroll', update);
}
