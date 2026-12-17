/* Auto-play clips for the presentation: ?play=<clip> runs one step of the prototype and its move to the next screen,
   then loops. A soft ring marks each tap. Each clip starts on its own screen; &stage=N picks up after a page change. */
(function () {
  const q = new URLSearchParams(location.search), id = q.get('play');
  if (!id) return;
  const stage = +(q.get('stage') || 0);
  const root = /\/(flow|screens)\//.test(location.pathname) ? '../' : '';
  const url = (page, st) => root + page + '?play=' + id + '&noauto=1' + (st ? '&stage=' + st : '');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (sel) => (typeof sel === 'string' ? document.querySelector(sel) : sel);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ring(el) {
    const r = el.getBoundingClientRect(), d = document.createElement('div');
    d.className = 'tap';
    d.style.left = r.left + r.width / 2 + 'px'; d.style.top = r.top + r.height / 2 + 'px';
    document.body.appendChild(d); setTimeout(() => d.remove(), 700);
  }
  // Scroll only the phone's own scroll area, never the page around it (the clips sit in a presentation page).
  function inView(el) {
    const m = el.closest('.main,.sh-body'); if (!m) return;
    const r = el.getBoundingClientRect(), mr = m.getBoundingClientRect();
    if (r.bottom > mr.bottom - 90) m.scrollTop += r.bottom - mr.bottom + 110;
    else if (r.top < mr.top) m.scrollTop -= mr.top - r.top + 20;
  }
  async function tap(sel, go) {
    const el = $(sel); if (!el) return;
    inView(el); ring(el); await wait(260);
    if (go) { location.href = url(go[0], go[1]); return; }
    el.click(); await wait(500);
  }
  async function type(sel, text) {
    const el = $(sel); el.focus({ preventScroll: true });
    for (const ch of text) { el.value += ch; await wait(calm ? 0 : 45); }
    await wait(300);
  }
  const loop = (ms) => setTimeout(() => { location.href = url(CLIPS[id].start); }, ms);
  const byText = (sel, t) => [...document.querySelectorAll(sel)].find((x) => x.textContent.trim().startsWith(t));

  // &at=start: show the clip's opening moment, frozen, and don't play. The deck shows this until Play is pressed.
  const AT = {
    // Step 1: Aditi has already said where, when and who; Caravan heard her.
    trip: () => {
      const feed = $('#chat'), f = $('form[data-chat]'); if (!feed || !f) return;
      const msg = (who, cls, t) => { const m = document.createElement('div'); m.className = 'msg2 ' + cls;
        m.innerHTML = '<span class="nm">' + who + '</span><div class="bb"></div>'; m.querySelector('.bb').textContent = t; feed.append(m); };
      document.body.classList.add('chatting');
      msg('Aditi', 'me', 'I want to plan a trip');
      msg('Caravan', 'bot', 'Lovely. Where to, roughly when, and who’s coming? Add a rough amount each if you like. Only you see that.');
      msg('Aditi', 'me', 'Goa in Feb, 6 of us, ~₹15k each');
      msg('Caravan', 'bot', 'Got it. Here’s what I heard.');
      const m = $('.main'); if (m) m.scrollTop = m.scrollHeight;
    },
    // Step 7: Rohan's Claude asks before holding seats.
    hold: () => { const b = $('.row.now .cta'); if (b) b.click(); },
    // Step 8: the stay vote is open.
    vote: () => { const b = $('.pill-btn'); if (b) b.click(); },
  };
  // Step 6: only Rohan's question and the status card. The Gemini note and Claude's steps arrive on Play.
  AT.work = () => { const r = $('[data-w="relay"]'), st = $('details.steps'); if (r) r.hidden = true; if (st) st.hidden = true; };
  AT.hello = AT.trip;
  if (q.get('at') === 'start') {
    const go = () => setTimeout(() => AT[id] && AT[id](), 50);
    if (document.readyState === 'complete') go(); else addEventListener('load', go);
    return;
  }

  const CLIPS = {
    hello: { start: 'flow/01-land.html', 0: async () => {
      await wait(1600); await type('.box textarea', 'I want to plan a trip'); await tap('.box button'); await wait(2600); loop(1800); } },
    trip: { start: 'flow/01-land.html', 0: async () => {
      await wait(900); await type('.box textarea', 'I want to plan a trip'); await tap('.box button'); await wait(1500);
      await type('.box textarea', 'Goa in Feb, 6 of us, ~₹15k each');
      $('form[data-chat]').dataset.next = '02-allow.html?play=trip&noauto=1&stage=1';
      await tap('.box button'); },
      1: async () => { await wait(3200); loop(0); } },
    allow: { start: 'flow/02-allow.html', 0: async () => {
      await wait(1200); await tap(byText('.sw', 'Must-haves')); await wait(500); await tap('.foot .cta', ['flow/03-loading.html', 1]); },
      1: async () => { await wait(2600); location.href = url('flow/04-people.html', 2); },
      2: async () => { await wait(1800); loop(0); } },
    people: { start: 'flow/04-people.html', 0: async () => {
      await wait(1200); await tap('button[aria-label="Add Dev"]'); await wait(600); await tap('.foot .cta', ['flow/05-waiting.html', 1]); },
      1: async () => { await wait(2600); loop(0); } },
    nudge: { start: 'flow/05-waiting.html', 0: async () => {
      await wait(1400); await tap('.foot .ghost'); await wait(1600); await tap('a.wait', ['flow/06-invite.html', 1]); },
      1: async () => { await wait(2600); loop(0); } },
    join: { start: 'flow/06-invite.html', 0: async () => {
      await wait(1800); await tap('.foot .cta', ['flow/07-assistant.html', 1]); },
      1: async () => { await wait(2400); loop(0); } },
    pick: { start: 'flow/07-assistant.html', 0: async () => {
      await wait(1100); await tap(byText('.opt', 'ChatGPT')); await wait(500); await tap(byText('.opt', 'Claude'));
      await wait(500); await tap('.foot .cta', ['flow/08-connected.html', 1]); },
      1: async () => { await wait(2600); loop(0); } },
    search: { start: 'flow/08-connected.html', 0: async () => {
      await wait(1600); await tap('.foot .cta', ['flow/09-search.html', 1]); },
      1: async () => { await wait(3200); location.href = url('screens/a-plan.html', 2); },
      2: async () => { await wait(2200); loop(0); } },
    hold: { start: 'screens/a-plan.html', 0: async () => {
      await wait(1400); await tap('.row.now .cta'); await wait(900); await tap('#sh-hold .cta'); await wait(2600); loop(0); } },
    menu: { start: 'screens/a-plan.html', 0: async () => {
      await wait(1200); await tap('.ib'); await wait(500); await tap(byText('#trip-menu [data-mi]', 'Who sees what'));
      await wait(2000); await tap('.ib'); await wait(900); loop(0); } },
    vote: { start: 'screens/a-plan.html', 0: async () => {
      await wait(1200); await tap('.pill-btn'); await wait(800); await tap(byText('#sh-vote .picks button', 'Palm Grove'));
      await wait(600); await tap('#sh-vote .cta'); await wait(2400); loop(0); } },
    // Step 6 · Work: friends' helpers show status only; a Gemini's note arrives without a name; your own Claude's log grows.
    work: { start: 'screens/u-work.html', 0: async () => {
      const relay = $('[data-w="relay"]'), meera = $('[data-w="meera"]'), log = $('[data-w="log"]'), steps = $('details.steps');
      relay.hidden = true; if (steps) steps.hidden = true; await wait(1400);
      meera.className = 'pill ok dot live-in'; meera.textContent = 'Done'; await wait(700);
      relay.hidden = false; relay.classList.add('live-in'); await wait(1500);
      const li = document.createElement('li'); li.className = 'live-in';
      li.innerHTML = '<time>9:31 pm</time><div><b>Added a veg-friendly dinner stop</b><p>From the group’s note. No names shared.</p></div>';
      log.prepend(li); if (steps) { steps.hidden = false; steps.classList.add('live-in'); } await wait(3000); loop(0); } },
    // Step 9 · Pay: Rohan approves only his own ₹7,300; the group count moves, amounts stay private.
    pay: { start: 'screens/u-pay.html', 0: async () => {
      await wait(1400); await tap('[data-p="share"] .cta'); await wait(900); await tap('#sh-upi .cta'); await wait(2800); loop(0); } },
    // Step 10 · Booked: each part confirms, then the train ticket opens.
    booked: { start: 'screens/u-booked.html', 0: async () => {
      const pills = [...document.querySelectorAll('.itin .pill')];
      pills.forEach((p) => { p.className = 'pill dot'; p.textContent = 'Booking…'; });
      await wait(900);
      for (const p of pills) { p.className = 'pill ok dot live-in'; p.textContent = 'Booked'; await wait(520); }
      await wait(900); await tap('.itin .tk'); await wait(2600); loop(0); } },
  };
  const c = CLIPS[id]; if (!c || !c[stage]) return;
  const run = () => setTimeout(() => c[stage](), 50);
  if (document.readyState === 'complete') run(); else addEventListener('load', run);
})();
