/* Caravan app shell and prototype wiring.
   Shell: glass header on scroll, glass menu from the dots, the orange character in loading and search states.
   Prototype: data-go (go to a screen), data-toast (show a note), data-auto (move on after data-delay ms),
   data-fill (chip fills the box), switches, radios, add buttons, and the "Hold the seats" ask.
   Demo params for stills: ?menu=1 opens the menu, ?scroll=N scrolls first, ?still=1 freezes motion and timers. */
(function () {
  const still = /[?&]still=1/.test(location.search);
  const top = document.querySelector('.top');
  const main = document.querySelector('.main');
  const btn = document.querySelector('.ib');
  const menu = document.getElementById('trip-menu');

  if (top && main) {
    const sync = () => top.classList.toggle('scrolled', main.scrollTop > 4);
    main.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  // The header itself grows into the menu panel (Slash frame), with a soft scrim behind it.
  let scrim;
  const openMenu = (on, kb) => {
    menu.hidden = !on;
    top.classList.toggle('open', on);
    btn.setAttribute('aria-expanded', String(on));
    btn.setAttribute('aria-label', on ? 'Close menu' : 'Menu');
    if (on) { scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.insertBefore(scrim, top); }
    else if (scrim) { scrim.remove(); scrim = null; }
    if (on && kb) menu.querySelector('a,button').focus({ preventScroll: true });
  };
  if (btn && menu) {
    btn.addEventListener('click', (e) => { e.stopPropagation(); openMenu(menu.hidden, e.detail === 0); });
    document.addEventListener('click', (e) => { if (!menu.hidden && !top.contains(e.target)) openMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); btn.focus(); } });
    if (/[?&]menu=1/.test(location.search)) openMenu(true);
    const mi = location.search.match(/[?&]mi=(\d+)/);
    if (mi && !menu.hidden) { const b = menu.querySelectorAll('[data-mi]')[+mi[1]]; if (b) b.click(); }
  }

  const sc = location.search.match(/[?&]scroll=(\d+)/);
  if (sc && main) { main.scrollTop = +sc[1]; main.dispatchEvent(new Event('scroll')); }

  if (window.Caravan) {
    if (Caravan.HUES && Caravan.HUES.saffron) Caravan.hue('saffron');
    if (still) Caravan.still(true);
    // A character inside a closed sheet waits until the sheet opens, so it is sized for where it shows.
    document.querySelectorAll('[data-cv]').forEach((host) => { if (!host.closest('.sheet[hidden]')) bootCv(host); });
  }
  function bootCv(host) {
    if (!window.Caravan || host.dataset.booted) return; host.dataset.booted = '1';
    {
      // Caravan faces you everywhere in the app.
      const cv = Caravan.create(host, { shape: 'dome', facing: 'front', state: host.dataset.cv || null, expr: host.dataset.expr || undefined, tight: true, label: host.dataset.label || 'Caravan' });
      // Keep a face that has no looping state alive: cycle its expressions and glance around every few seconds.
      let alive = null;
      if (!still && !host.dataset.cv && cv && cv.expr) {
        const list = (host.dataset.alive || host.dataset.expr || 'idle').split(',');
        let i = 0;
        alive = setInterval(() => {
          i = (i + 1) % list.length; cv.expr(list[i]);
          if (cv.look) cv.look(Math.round(Math.random() * 16 - 8), Math.round(Math.random() * 8 - 4));
          if (list.length === 1 && cv.replay) cv.replay();
        }, 2400);
      }
      // data-done="happy" data-done-after="ms": the face settles on that feeling once the work is done,
      // and the card's line (data-done-text) says what it found.
      if (!still && cv && cv.expr && host.dataset.done) {
        setTimeout(() => {
          clearInterval(alive); cv.expr(host.dataset.done); if (cv.replay) cv.replay();
          const b = host.parentElement.querySelector('.t b'), sm = host.parentElement.querySelector('.t small');
          const [h, sub] = (host.dataset.doneText || '').split('|');
          if (b && h) b.textContent = h; if (sm && sub) sm.textContent = sub;
          host.setAttribute('aria-label', h || host.dataset.done);
        }, +host.dataset.doneAfter || 2600);
      }
    }
  }

  /* ---------- prototype ---------- */
  let toastTimer;
  function toast(text, go, link, kind) {
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    const t = document.createElement('div');
    // Blade-style: success is green by default; "not wired up" and "okay, later" notes stay neutral.
    kind = kind || (/^(Prototype|Okay|Pinned)/.test(text) ? 'info' : 'ok');
    t.className = 'toast ' + kind;
    t.setAttribute('role', 'status');
    const m = document.createElement('span'); m.className = 'msg'; m.textContent = text; t.appendChild(m);
    if (go) { const a = document.createElement('a'); a.href = go; a.textContent = (link || 'Open') + ' ›'; t.appendChild(a); }
    document.body.appendChild(t);
    // Without tabs, sit just above the footer buttons so the note never covers them.
    const foot = !document.querySelector('body>.tabs') && document.querySelector('.foot');
    if (foot) t.style.bottom = Math.max(28, innerHeight - foot.getBoundingClientRect().top + 12) + 'px';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), go ? 6000 : 2600);
  }

  const MENU = {
    'Pause my agent': 'Claude is paused. Others see “Paused”.',
    'Leave the trip': 'Prototype: leaving is not wired up',
    'Share trip link': 'Trip link copied',
  };
  const SAY = {
    'Not now': 'Okay. Your Claude will ask again tomorrow.',
    'Step in': 'You’re in charge of Travel now. Claude is paused.',
    'Change the ask': 'Tell your Claude what to change below.',
    'Hold later': 'Okay. I’ll remind you tonight at 9.',
    'Look at buses': 'Prototype: buses are not wired up',
    'Use Caravan': 'Caravan takes over Travel. Nothing is lost.',
    'Plan': 'Pinned plan: 3 of 5 done',
    'Show 4 more': 'Prototype: the full list is not wired up',
  };
  const SHEET_OK = {
    vote: 'Vote in. Others see “Voted”, not which stay.',
    change: 'Sent to Claude. It asks you before anything new costs money.',
    cancel: 'Goa gang is cancelled. Holds released; nothing was charged.',
    keep: 'Asked everyone privately. You’ll hear by 8 pm.',
  };
  // Pay: only your own share. The group count moves; nobody sees amounts.
  function paid() {
    const share = document.querySelector('[data-p="share"]'); if (!share) return;
    share.classList.add('paid');
    const me = document.querySelector('[data-p="me"]'); if (me) { me.className = 'pill ok dot'; me.textContent = 'Paid'; }
    const bars = document.querySelectorAll('[data-p="meter"] i'), n = document.querySelectorAll('[data-p="meter"] i.on').length;
    if (bars[n]) bars[n].classList.add('on');
    const c = document.querySelector('[data-p="count"]'); if (c) c.textContent = (n + 1) + ' of 6 paid';
    toast('Paid ₹7,300. The group sees ' + (n + 1) + ' of 6 paid.');
  }
  // Nudge confirms in place: each invited row says "Nudged", the button says when. No floating note.
  function nudge(el) {
    document.querySelectorAll('.wait .pill:not(.ok)').forEach((p) => {
      p.className = 'pill nudged'; p.textContent = p.textContent.includes('›') ? 'Nudged ›' : 'Nudged';
    });
    el.disabled = true; el.textContent = '✓ Nudged on WhatsApp · 9:12 pm';
  }
  function hold(el) {
    const card = el.closest('.row,.ck,.msg,.card') || el.parentElement.parentElement;
    card.querySelectorAll('.pill.need').forEach((p) => { p.className = 'pill held'; p.textContent = 'Held · 48 h'; });
    const box = card.querySelector('.box.need'); if (box) { box.className = 'box on'; box.textContent = '✓'; }
    el.parentElement.innerHTML = '<p class="lock" style="margin:0">6 seats held till Sat 9:26 pm. Nothing charged.</p>';
    toast('6 seats held for 48 hours. Each person pays their own.');
  }

  /* Sheets: modal, one at a time. Focus moves in and stays in; Esc, the scrim, the grabber drag or a button closes it;
     focus goes back to whatever opened it. The screen behind is inert while it is open. */
  let sheet = null, opener = null, shScrim = null, kbd = null;
  const behind = () => [main, document.querySelector('.tabs'), top].filter(Boolean);
  const focusables = (el) => [...el.querySelectorAll('button,a[href],textarea,input,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
  function openSheet(id, from) {
    const el = document.getElementById('sh-' + id); if (!el) return;
    if (menu && !menu.hidden) openMenu(false);
    if (sheet) closeSheet(true);
    sheet = el; opener = from || null;
    shScrim = document.createElement('div'); shScrim.className = 'sh-scrim'; document.body.appendChild(shScrim);
    shScrim.addEventListener('click', () => closeSheet());
    el.hidden = false; document.body.appendChild(el);
    el.querySelectorAll('[data-cv]').forEach(bootCv);
    behind().forEach((b) => b.setAttribute('inert', ''));
    // Focus the sheet itself (screen readers read its title); Tab then moves to its first control.
    el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
  }
  function closeSheet(quiet) {
    if (!sheet) return;
    sheet.hidden = true; shScrim && shScrim.remove(); shScrim = null; keyboard(false);
    behind().forEach((b) => b.removeAttribute('inert'));
    const back = opener; sheet = null; opener = null;
    if (!quiet && back && back.isConnected) back.focus({ preventScroll: true });
  }
  function keyboard(on) {
    document.body.classList.toggle('kb', on);
    if (on && !kbd) {
      kbd = document.createElement('div'); kbd.className = 'kbd'; kbd.setAttribute('aria-hidden', 'true');
      kbd.innerHTML = [10, 9, 9, 1].map((n) => '<div>' + '<i></i>'.repeat(n) + '</div>').join('');
      document.body.appendChild(kbd); document.body.style.setProperty('--kb', '291px');
    } else if (!on && kbd) { kbd.remove(); kbd = null; document.body.style.removeProperty('--kb'); }
  }
  document.addEventListener('keydown', (e) => {
    if (!sheet) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key === 'Tab') {
      const f = focusables(sheet); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // In the prototype a stand-in keyboard rises when a sheet's text box is focused; on a phone, visualViewport does it.
  document.addEventListener('focusin', (e) => { if (sheet && e.target.matches('.sheet textarea')) keyboard(true); });
  document.addEventListener('focusout', (e) => { if (sheet && e.target.matches('.sheet textarea')) setTimeout(() => { if (!sheet || !sheet.contains(document.activeElement) || !document.activeElement.matches('textarea')) keyboard(false); }, 0); });
  if (window.visualViewport) visualViewport.addEventListener('resize', () => {
    if (kbd) return;
    const gap = Math.max(0, window.innerHeight - visualViewport.height);
    document.body.style.setProperty('--kb', gap > 80 ? gap + 'px' : '0px');
  });
  // Drag the grabber down to close.
  document.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.sheet .grab'); if (!g || !sheet) return;
    const y0 = e.clientY, s = sheet; g.setPointerCapture(e.pointerId);
    const mv = (ev) => { s.style.transform = 'translateY(' + Math.max(0, ev.clientY - y0) + 'px)'; };
    const up = (ev) => { g.removeEventListener('pointermove', mv); s.style.transform = ''; if (ev.clientY - y0 > 80) closeSheet(); };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up, { once: true });
  });
  // Picks inside a sheet act as a radio group and name the button.
  document.addEventListener('click', (e) => {
    const r = e.target.closest('.picks [role=radio]'); if (!r) return;
    r.parentElement.querySelectorAll('[role=radio]').forEach((x) => x.setAttribute('aria-checked', String(x === r)));
    const out = r.closest('.sheet').querySelector('[data-pick-out]'); if (out) out.textContent = 'Vote for ' + r.querySelector('b').textContent;
  });
  const qs = new URLSearchParams(location.search);
  if (qs.get('text') === 'xl') document.body.classList.add('xl');
  if (qs.get('sheet')) setTimeout(() => {
    openSheet(qs.get('sheet'), document.querySelector('[data-sheet="' + qs.get('sheet') + '"]'));
    if (qs.get('kb') === '1') { const t = sheet && sheet.querySelector('textarea'); if (t) t.focus(); }
  }, 0);

  const GO = {
    'Try again': '../screens/a-plan.html',
    'Reconnect Claude': '../screens/a-assistant.html',
    'Try 11 or 13 Feb': '../flow/09-search.html',
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('a,button,[role=switch],[role=radio]');
    if (!el || el === btn) return;
    const label = (el.textContent || '').trim().replace(/\s+/g, ' ');

    if (el.dataset.fill) {
      const box = document.querySelector('.box textarea');
      if (box) { box.value = el.dataset.fill; box.focus({ preventScroll: true }); }
      return;
    }
    if (el.getAttribute('role') === 'switch') {
      const on = el.getAttribute('aria-checked') !== 'true';
      el.setAttribute('aria-checked', String(on));
      const tg = el.querySelector('.tg'); if (tg) tg.classList.toggle('off', !on);
      return;
    }
    if (el.getAttribute('role') === 'radio') {
      const group = el.closest('[role=radiogroup]') || document;
      group.querySelectorAll('[role=radio]').forEach((r) => { r.setAttribute('aria-checked', 'false'); r.classList.remove('sel'); });
      el.setAttribute('aria-checked', 'true'); el.classList.add('sel');
      const out = document.querySelector('[data-cta-out]');
      if (out && el.dataset.cta) out.textContent = el.dataset.cta;
      return;
    }
    if (el.classList.contains('add')) {
      const on = el.getAttribute('aria-pressed') !== 'true';
      const who = el.closest('.person').querySelector('b').textContent;
      el.setAttribute('aria-pressed', String(on)); el.classList.toggle('on', on);
      el.textContent = on ? '✓' : '+'; el.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + who);
      const n = document.querySelector('[data-count]');
      if (n) n.textContent = 1 + document.querySelectorAll('.add[aria-pressed=true]').length;
      return;
    }
    if (el.dataset.go) { location.href = el.dataset.go; return; }
    if (el.hasAttribute('data-nudge')) { nudge(el); return; }
    if (el.dataset.toast) { toast(el.dataset.toast, el.dataset.toastGo, el.dataset.toastLink); return; }

    if (menu && menu.contains(el)) {
      if (el.hasAttribute('data-mi')) {
        const info = el.nextElementSibling, on = info.hidden;
        menu.querySelectorAll('.mi').forEach((m) => { m.hidden = true; });
        menu.querySelectorAll('[data-mi]').forEach((m) => m.setAttribute('aria-expanded', 'false'));
        info.hidden = !on; el.setAttribute('aria-expanded', String(on));
        return;
      }
      if (MENU[label]) { e.preventDefault(); openMenu(false); toast(MENU[label]); }
      return;
    }
    if (el.dataset.sheet) { openSheet(el.dataset.sheet, el); return; }
    if (el.hasAttribute('data-sheet-close')) { closeSheet(); return; }
    if (el.dataset.sheetOk) {
      const ok = el.dataset.sheetOk, from = opener; closeSheet();
      if (ok === 'hold' && from) hold(from);
      else if (ok === 'upi') paid();
      else if (SHEET_OK[ok]) toast(SHEET_OK[ok]);
      return;
    }
    if (el.closest('.picks') && el.getAttribute('role') === 'radio') return;
    if (label === 'Hold the seats') { hold(el); return; }
    if (SAY[label]) { toast(SAY[label]); return; }
    if (GO[label]) { location.href = GO[label]; return; }
    if (el.matches('.comp button')) {
      const input = el.parentElement.querySelector('input');
      if (input && input.value) toast('Sent'); else toast('Type a message first', null, null, 'warn'); if (input) input.value = '';
      return;
    }
    if (el.getAttribute('href') === '#') { e.preventDefault(); toast('Prototype: not wired up'); }
  });

  document.querySelectorAll('form').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const go = f.querySelector('[data-go]'); if (go) location.href = go.dataset.go;
  }));

  // Landing chat: messages show one at a time behind typing dots, and the screen keeps to the newest line.
  // Nothing starts until she says she wants to plan a trip; her next message is the trip itself.
  const chatForm = document.querySelector('form[data-chat]');
  if (chatForm) {
    const feed = document.getElementById('chat'), main = document.querySelector('.main');
    const q = chatForm.querySelector('textarea');
    const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const toEnd = () => { main.scrollTop = main.scrollHeight; requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; }); };
    const add = (who, cls, html) => {
      const m = document.createElement('div');
      m.className = 'msg2 ' + cls;
      m.innerHTML = '<span class="nm">' + who + '</span><div class="bb">' + html + '</div>';
      feed.append(m); toEnd(); return m.querySelector('.bb');
    };
    const reply = (html, then) => {
      const bb = add('Caravan', 'bot', '<i></i><i></i><i></i>');
      bb.classList.add('typing'); bb.setAttribute('aria-label', 'Caravan is typing');
      setTimeout(() => { bb.classList.remove('typing'); bb.removeAttribute('aria-label'); bb.innerHTML = html; toEnd(); if (then) then(); }, 900);
    };
    let step = 0;
    chatForm.addEventListener('submit', () => {
      const v = q.value.trim(); if (!v) return;
      q.value = '';
      add(chatForm.dataset.me, 'me', esc(v));
      if (step === 0) {
        if (/\b(trip|travel|holiday|vacation|getaway)\b/i.test(v)) {
          step = 1; document.body.classList.add('chatting'); q.placeholder = 'Where, when, who, how much each';
          reply('Lovely. Where to, roughly when, and who’s coming? Add a rough amount each if you like. Only you see that.');
        } else {
          reply('I plan group trips. Say “I want to plan a trip” when you’re ready.');
        }
      } else if (step === 1) {
        step = 2; sessionStorage.setItem('cv-ask', v);
        reply('Got it. Here’s what I heard.', () => setTimeout(() => { location.href = chatForm.dataset.next; }, 700));
      }
    });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); chatForm.requestSubmit(); } });
  }
  const asked = document.querySelector('[data-ask]'), said = sessionStorage.getItem('cv-ask');
  if (asked && said) asked.textContent = said;

  if (!still && !/[?&]noauto=1/.test(location.search)) document.querySelectorAll('[data-auto]').forEach((el) => {
    setTimeout(() => { location.href = el.dataset.auto; }, +(el.dataset.delay || 3000));
  });
})();
