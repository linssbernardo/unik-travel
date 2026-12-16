/* Unik Travel. Enquiries are composed here and sent by the guest from WhatsApp or email.
   track() only fills window.dataLayer: nothing leaves the browser until an analytics tool is connected. */
(function () {
  var CONTACTS = {"default": {"whatsapp": "", "email": ""}, "booking": {"whatsapp": "", "email": ""}, "charter": {"whatsapp": "", "email": ""}, "partner": {"whatsapp": "", "email": ""}};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var funnel = document.body.dataset.funnel;

  window.dataLayer = window.dataLayer || [];
  function track(name, data) { window.dataLayer.push(Object.assign({ event: name, funnel: funnel, page: location.pathname }, data || {})); }

  /* First-touch source, kept for this tab only, so a sale closed on WhatsApp can be traced to its channel. */
  var src = {};
  try { src = JSON.parse(sessionStorage.getItem('unik-src') || 'null'); } catch (e) {}
  if (!src || !src.s) {
    var q = new URLSearchParams(location.search), ref = '';
    try { ref = document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).host : ''; } catch (e) {}
    src = { s: q.get('utm_source') || ref || 'direct', m: q.get('utm_medium') || '', c: q.get('utm_campaign') || '', l: location.pathname };
    try { sessionStorage.setItem('unik-src', JSON.stringify(src)); } catch (e) {}
  }
  var ref_id = 'UT-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();

  /* Menu */
  var menu = $('.menu'), nav = $('#nav');
  menu.addEventListener('click', function () { menu.setAttribute('aria-expanded', String(nav.classList.toggle('open'))); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.focus(); } });

  var n = new Date(), today = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
  $$('input[type=date]').forEach(function (i) { i.min = today; });

  /* Contacts, per funnel with fallback */
  function contact(form) { var a = CONTACTS[form] || {}, d = CONTACTS['default'] || {}; return a.whatsapp || a.email ? a : d; }
  var dc = contact(funnel), slot = $('[data-contact]');
  if (slot) slot.innerHTML = (dc.whatsapp ? '<a href="https://wa.me/' + dc.whatsapp + '">WhatsApp</a>' : '') + (dc.email ? '<a href="mailto:' + dc.email + '">' + dc.email + '</a>' : '');

  /* Booking estimate */
  var book = $('#book');
  function estimate() {
    var f = book.elements, adults = Math.max(0, +f.adults.value || 0), kids = f.children ? Math.max(0, +f.children.value || 0) : 0;
    var sum = adults * (+book.dataset.price + +book.dataset.fee) + (f.transport ? (adults + kids) * +f.transport.value : 0) + (f.cart && f.cart.checked ? +f.cart.value : 0);
    $('#est').textContent = 'US$' + sum.toLocaleString('en-US');
    $('#kidnote').hidden = !kids;
    return sum;
  }
  if (book) { book.addEventListener('input', estimate); estimate(); track('view_item', { item: book.dataset.product, price: +book.dataset.price + +book.dataset.fee }); }

  function say(form, text, el) {
    var er = $('.err', form); er.textContent = text; er.hidden = !text;
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
  }
  function nameOf(el) { return el.closest('label').firstChild.textContent.trim().toLowerCase(); }
  function invalid(scope) {
    var bad = $$('input,select,textarea', scope).filter(function (i) { i.removeAttribute('aria-invalid'); return !i.checkValidity(); })[0];
    var need = { date: 'Choose a date for your day out.', name: 'Add your name so we know who to reply to.', reply: 'Add an email or WhatsApp number so we can reply.', Guests: 'Tell us how many guests.', Company: 'Add the name of your hotel or company.', Location: 'Add the location of the property.' };
    return bad ? [bad, bad.validity.valueMissing ? need[bad.name] || 'Fill in ' + nameOf(bad) + '.' : bad.type === 'date' ? 'Choose a date from today onwards.' : 'Check ' + nameOf(bad) + ': use a number from ' + bad.min + ' to ' + bad.max + '.'] : null;
  }
  function nice(v) { return new Date(v + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }); }

  function compose(form) {
    var type = form.dataset.form, L = [], f = form.elements;
    var add = function (k, v) { if (v) L.push(k + ': ' + v); };
    if (type === 'booking') {
      L.push('Hi Unik Travel, I’d like to request ' + form.dataset.product + '.', '');
      add('Date', nice(f.date.value)); add('Departure', f.departure && f.departure.value);
      add('Guests', f.adults.value + (+f.adults.value === 1 ? ' adult' : ' adults') + (f.children && +f.children.value ? ', ' + f.children.value + (+f.children.value === 1 ? ' child' : ' children') : ''));
      if (f.transport && +f.transport.value) add('Transport from', f.transport.selectedOptions[0].text.replace(/ \(.*/, ''));
      if (f.cart && f.cart.checked) add('Golf cart', 'yes');
      add('Estimate shown', $('#est').textContent);
    } else {
      L.push(type === 'charter' ? 'Hi Unik Travel, I’d like a quote for a private charter.' : 'Hello Unik Travel, I’d like to discuss a hotel partnership.', '');
      $$('input,select,textarea', form).forEach(function (i) { if (i.name !== 'name' && i.name !== 'reply') add(i.name, i.type === 'date' && i.value ? nice(i.value) : i.value.trim()); });
    }
    add('Name', f.name ? form.querySelector('[name=name]').value.trim() : ''); add('Reply to', form.querySelector('[name=reply]').value.trim());
    L.push('', 'Ref ' + ref_id + ' · ' + [src.s, src.m, src.c].filter(Boolean).join('/'));
    return L.join('\n');
  }

  $$('form[data-form]').forEach(function (form) {
    var type = form.dataset.form, to = contact(type), send = $('[data-send]', form), fine = $('[data-fine]', form), started = false;
    if (to.whatsapp) send.innerHTML += '<button class="btn wa" type="button" data-ch="whatsapp"><svg aria-hidden="true"><use href="#wa"/></svg>Continue on WhatsApp</button>';
    if (to.email) send.innerHTML += '<button class="btn ' + (to.whatsapp ? 'ghost' : 'primary') + '" type="button" data-ch="email">Continue by email</button>';
    if (!send.innerHTML) { send.innerHTML = '<button class="btn" type="button" disabled>Requests open soon</button>'; fine.textContent = 'Preview only: no contact has been connected yet.'; }
    form.addEventListener('input', function (e) { e.target.removeAttribute('aria-invalid'); if (!started) { started = true; track('form_start', { form: type }); } });
    form.addEventListener('submit', function (e) { e.preventDefault(); var b = $('[data-next]:not([hidden])', form) || $('[data-ch]', send); if (b) b.click(); });
    send.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ch]'); if (!b) return;
      var bad = invalid(form); if (bad) { track('form_error', { form: type, field: bad[0].name }); return say(form, bad[1], bad[0]); }
      say(form, '');
      var text = compose(form), ch = b.dataset.ch;
      /* Intent only. A lead counts when the message arrives; a sale when it is paid. Match both on ref. */
      track('enquiry_opened', { form: type, channel: ch, ref: ref_id, value: book ? estimate() : undefined });
      if (ch === 'whatsapp') window.open('https://wa.me/' + to.whatsapp + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
      else location.href = 'mailto:' + to.email + '?subject=' + encodeURIComponent(({ booking: form.dataset.product + ' request', charter: 'Private charter request', partner: 'Hotel partnership' })[type] + ' ' + ref_id) + '&body=' + encodeURIComponent(text);
      fine.textContent = 'Your message is open in ' + (ch === 'whatsapp' ? 'WhatsApp' : 'your email app') + '. Press send there to reach us. Your reference is ' + ref_id + '.';
    });
  });

  /* Charter steps */
  $$('.steps-form').forEach(function (form) {
    var steps = $$('[data-step]', form), i = 0, next = $('[data-next]', form), back = $('[data-back]', form);
    function show(k, focus) {
      i = k; steps.forEach(function (s, j) { s.hidden = j !== i; });
      back.hidden = i === 0; next.hidden = i === steps.length - 1;
      $('.progress', form).textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
      if (focus) $('input,select', steps[i]).focus();
    }
    next.addEventListener('click', function () {
      var bad = invalid(steps[i]), old = $('.steperr', steps[i]); if (old) old.remove();
      if (bad) { var p = document.createElement('p'); p.className = 'err steperr'; p.setAttribute('role', 'alert'); p.textContent = bad[1]; steps[i].appendChild(p); bad[0].setAttribute('aria-invalid', 'true'); return bad[0].focus(); }
      track('form_step', { form: 'charter', step: i + 1 }); show(i + 1, true);
    });
    back.addEventListener('click', function () { show(i - 1, true); });
    show(0);
  });

  /* Experience filters, kept in the address so a filtered list can be shared */
  var filters = $('#filters');
  if (filters) {
    var cards = $$('.cards .card[data-audience]');
    var apply = function (log) {
      var f = filters.elements, shown = 0, q = new URLSearchParams();
      cards.forEach(function (c) {
        var ok = (!f.audience.value || c.dataset.audience === f.audience.value) && (!f.dep.value || c.dataset.dep.split(' ').indexOf(f.dep.value) > -1 && c.dataset.boat === 'yes') && (!f.boat.value || c.dataset.boat === f.boat.value);
        c.hidden = !ok; shown += ok;
      });
      ['audience', 'dep', 'boat'].forEach(function (k) { if (f[k].value) q.set(k, f[k].value); });
      $('#count').textContent = shown + (shown === 1 ? ' experience' : ' experiences'); $('#none').hidden = shown > 0;
      if (log) { history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); track('filter', { results: shown }); }
    };
    var init = new URLSearchParams(location.search);
    ['audience', 'dep', 'boat'].forEach(function (k) { if (init.get(k)) filters.elements[k].value = init.get(k); if (filters.elements[k].selectedIndex < 0) filters.elements[k].selectedIndex = 0; });
    filters.addEventListener('change', function () { apply(true); });
    filters.addEventListener('submit', function (e) { e.preventDefault(); });
    $('#clear').addEventListener('click', function () { filters.reset(); apply(true); });
    apply(false);
  }

  document.addEventListener('click', function (e) { var a = e.target.closest('a.btn'); if (a) track('cta_click', { label: a.textContent.trim(), to: a.getAttribute('href') }); });

  /* The sticky mobile button gets out of the way once its form is on screen */
  var bar = $('.bar'), target = bar && $('a', bar).getAttribute('href').charAt(0) === '#' && $($('a', bar).getAttribute('href'));
  if (target && 'IntersectionObserver' in window) new IntersectionObserver(function (x) { bar.classList.toggle('off', x[0].isIntersecting); }).observe(target);
})();
