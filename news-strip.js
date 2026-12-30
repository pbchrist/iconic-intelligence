// Fills each .ev-strip[data-news="cost|rules"] from /data/ai-news.json, newest first.
// The data file is refreshed automatically by Beastmaster's SearXNG + local Qwen feed updater.
// If the file can't load, the strip keeps the articles already written in the page.
(function () {
  var strips = document.querySelectorAll('.ev-strip[data-news]');
  if (!strips.length || !window.fetch) return;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function card(item, hidden) {
    var a = el('article', item.wide ? 'ev-item ev-wide' : 'ev-item');
    var small = el('small');
    small.appendChild(el('time', null, item.when));
    small.appendChild(document.createTextNode(' · ' + item.org));
    a.appendChild(small);
    a.appendChild(el('h3', null, item.title));
    if (item.summary) a.appendChild(el('p', null, item.summary));
    var src = el('p', 'ev-src');
    (item.sources || []).forEach(function (s, i) {
      if (!/^https:\/\//.test(s.url)) return;
      if (i) src.appendChild(document.createTextNode(' · '));
      var link = el('a', null, s.name);
      link.href = s.url; link.target = '_blank'; link.rel = 'noopener';
      if (hidden) link.tabIndex = -1;
      src.appendChild(link);
    });
    a.appendChild(src);
    return a;
  }

  fetch('/data/ai-news.json?h=' + Math.floor(Date.now() / 9e5))
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      strips.forEach(function (strip) {
        var want = strip.getAttribute('data-news');
        var items = (data.items || [])
          .filter(function (i) { return want === 'all' || i.strip === want; })
          .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        if (!items.length) return;
        var tracks = strip.querySelectorAll('.ev-track');
        tracks.forEach(function (t) {
          var isHidden = t.getAttribute('aria-hidden') === 'true';
          t.textContent = '';
          items.forEach(function (i) { t.appendChild(card(i, isHidden)); });
        });
        // Snappy, constant reading speed per card (~4.2s per card).
        var secs = Math.max(30, Math.round(items.length * 4.2));
        strip.style.setProperty('--ev-duration', secs + 's');
      });
    })
    .catch(function () { /* keep the static articles */ });
})();
