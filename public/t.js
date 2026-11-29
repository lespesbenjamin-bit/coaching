/* Mesure d'audience anonyme — Coach Padel Toulouse. Sans cookie : un identifiant aléatoire par visite (sessionStorage), jamais relié à une personne.
   Respecte « Do Not Track » et « Global Privacy Control ». Pour exclure vos propres visites : ouvrez une fois /?notrack=1 sur votre appareil. */
(function () {
  try {
    var w = window, d = document, n = navigator, ss = w.sessionStorage, ls = w.localStorage, loc = w.location;
    if (/[?&]notrack=1/.test(loc.search)) { ls.setItem('cpt_notrack', '1'); }
    if (/[?&]notrack=0/.test(loc.search)) { ls.removeItem('cpt_notrack'); }
    if (ls.getItem('cpt_notrack') === '1') return;
    if (n.doNotTrack === '1' || w.doNotTrack === '1' || n.globalPrivacyControl) return;
    if (/^\/admin/.test(loc.pathname)) return;
    if (w.cptTrack) return;
    var vid = ss.getItem('cpt_v');
    if (!vid) { var a = new Uint8Array(8); (w.crypto || w.msCrypto).getRandomValues(a); vid = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); ss.setItem('cpt_v', vid); }
    var at = null; try { at = JSON.parse(ss.getItem('cpt_a') || 'null'); } catch (e) {}
    if (!at) {
      var q = new URLSearchParams(loc.search), rh = ''; try { rh = d.referrer ? new URL(d.referrer).hostname : ''; } catch (e) {}
      at = { r: rh, us: q.get('utm_source') || '', um: q.get('utm_medium') || '', uc: q.get('utm_campaign') || '' }; ss.setItem('cpt_a', JSON.stringify(at));
    }
    function send(name, kind, props) {
      var body = { v: vid, n: name, k: kind, p: loc.pathname, r: at.r, us: at.us, um: at.um, uc: at.uc };
      if (props) body.x = props; var s = JSON.stringify(body);
      try { if (n.sendBeacon && n.sendBeacon('/api/t', new Blob([s], { type: 'text/plain' }))) return; } catch (e) {}
      try { fetch('/api/t', { method: 'POST', body: s, keepalive: true, headers: { 'content-type': 'text/plain' } }); } catch (e) {}
    }
    w.cptTrack = function (name, props) { send(String(name).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40), 'event', props); };
    var last = '', seen = {};
    function page() { if (loc.pathname === last) return; last = loc.pathname; seen = {}; send('pageview', 'pageview'); }
    page();
    var ps = history.pushState, rs = history.replaceState;
    history.pushState = function () { var r = ps.apply(this, arguments); setTimeout(page, 0); return r; };
    history.replaceState = function () { var r = rs.apply(this, arguments); setTimeout(page, 0); return r; };
    w.addEventListener('popstate', function () { setTimeout(page, 0); });
    /* Profondeur de lecture : 50 % puis 90 %, une fois par page */
    var tk = false;
    w.addEventListener('scroll', function () {
      if (tk) return; tk = true;
      setTimeout(function () {
        tk = false; var h = d.documentElement, max = h.scrollHeight - w.innerHeight; if (max <= 0) return;
        var pct = (w.pageYOffset || h.scrollTop) / max * 100;
        [50, 90].forEach(function (t) { if (pct >= t && !seen['s' + t]) { seen['s' + t] = 1; w.cptTrack('scroll', { depth: t }); } });
      }, 400);
    }, { passive: true });
    /* Clics importants : détectés par la destination du lien, ou par data-track="nom" */
    var RULES = [[/^tel:/, 'call'], [/wa\.me|whatsapp/, 'whatsapp'], [/instagram\.com/, 'instagram'], [/\/reglement-jeu-concours/, 'rules'], [/\/bon-cadeau/, 'to_voucher'], [/\/reservation/, 'to_booking'], [/^mailto:/, 'email']];
    d.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('a,button,[data-track]') : null; if (!el) return;
      var label = el.getAttribute('data-track');
      if (!label && el.tagName === 'A') { var h = el.getAttribute('href') || ''; for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(h)) { label = RULES[i][1]; break; } }
      if (!label) return;
      var sec = el.closest('[id]'); w.cptTrack('cta_click', { label: label, where: sec ? String(sec.id).slice(0, 30) : 'page' });
    }, true);
  } catch (e) { /* la mesure ne doit jamais gêner le site */ }
})();
