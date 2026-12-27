/* ---------- side bar, light and dark, and the guide behind "How to use" ---------- */
(() => {
  const E = (id) => document.getElementById(id),
    W = studio.world,
    get = (k) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    put = (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch {}
    };
  /* light and dark */
  const setLook = (v) => {
    document.documentElement.dataset.look = v;
    E('lookText').textContent = v === 'dark' ? 'Light' : 'Dark';
    E('lookBtn').title = v === 'dark' ? 'Use light colours' : 'Use dark colours';
  };
  setLook(get('event-box-look') ?? 'light');
  E('lookBtn').onclick = () => {
    const v = document.documentElement.dataset.look === 'dark' ? 'light' : 'dark';
    put('event-box-look', v);
    setLook(v);
  };

  /* pictures follow their boxes when the layout changes */
  if (window.ResizeObserver) {
    const o = new ResizeObserver(() => requestAnimationFrame(() => dispatchEvent(new Event('resize'))));
    for (const k of ['stage', 'gxBox', 'gxFlat']) o.observe(E(k));
  }

  /* the guide. see = what is lit up, first = gets the page ready, task + done = something to try yourself */
  const nav = (p) => `.nav [data-page=${p}]`,
    page = (p) => async () => {
      if (W.page !== p) await W.go(p);
    },
    tab = (n) => () => {
      const b = [...E('gxTabs').children][n];
      if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
    },
    all =
      (...f) =>
      async () => {
        for (const q of f) await q();
      },
    wait = (t) => new Promise((r) => setTimeout(r, t)),
    B = studio.battle,
    box = () => W.boxNow,
    pressed = (q) => document.querySelector(q)?.getAttribute('aria-pressed') === 'true';
  const drive = async () => {
      await page('battle')();
      for (let i = 0; i < 300 && !E('btLoad').hidden; i++) await wait(100);
    },
    practice = (foes) => async () => {
      await drive();
      if (B.state?.mode !== 'free' || B.state.enemy.length !== foes || B.paused) B.play({ mode: 'free', level: 'easy', foes });
    };
  const CH = [
    {
      name: 'Find your way',
      about: 'The side bar, saving and languages',
      steps: [
        {
          first: page('boxes'),
          see: '.nav',
          title: 'All pages are here',
          text: 'Each button opens one page: boxes, drop zones, tanks, paints and the battle. You can switch at any time. Nothing gets lost.',
        },
        {
          see: '#rail .foot',
          title: 'Saved for you',
          text: 'Your work is saved in this browser all by itself. Here you also change the language, switch between light and dark, and open this guide again.',
        },
        { see: nav('gold'), title: 'Open a page', text: 'Try it now.', task: 'Click “Gold Box”.', done: () => W.page === 'gold' },
      ],
    },
    {
      name: 'Boxes',
      about: 'Pick a box, use a game look, add a picture',
      steps: [
        {
          first: page('boxes'),
          see: '#chips',
          title: 'Choose a box',
          text: 'The game has eight boxes. “All boxes” shows them together. Pick one to change only that one.',
          task: 'Click the “Gold” box in this row.',
          done: () => cur === 'gold',
        },
        {
          see: '#hist',
          title: 'Looks from the game',
          text: 'Every box the game ever had is in this list: holidays, birthdays, old ones. Choose a name and it goes on the box.',
        },
        {
          see: '#skAll',
          title: 'See them as pictures',
          text: 'The gallery shows all of them side by side, with a search.',
          task: 'Click “See all boxes”.',
          done: () => view === 'gold',
        },
        { see: '#gallery', title: 'The gallery', text: 'Click a box to use it. “Put it on” decides which box gets the look.' },
        {
          first: () => {
            if (view === 'gold') E('skAll').click();
          },
          see: '#drop',
          title: 'Your event picture',
          text: 'Drop a picture here to paint the boxes with it. The tools for size, colours and frame then appear below.',
        },
        {
          see: '#dl1,#dlall',
          title: 'Take it with you',
          text: 'Download one box or all eight. You get the PNG and the box.jpg file for the game.',
        },
      ],
    },
    {
      name: 'Gold Box editor',
      about: 'Change sides, edges and corners',
      steps: [
        {
          first: page('gold'),
          see: '#gxBox',
          title: 'Click what you want to change',
          text: 'Drag to turn the box, scroll to zoom. Click a side, an edge or a corner to choose it.',
          task: 'Click an edge of the box.',
          done: () => /edge/i.test(W.kindNow),
        },
        {
          see: '#gxScope',
          title: 'One edge or all of them',
          text: '“Only this edge” changes one. “Apply to all” gives the same style to all 12 edges and all 8 corners at once.',
          task: 'Click “Apply to all”.',
          done: () => E('gxScope').lastElementChild?.getAttribute('aria-pressed') === 'true',
        },
        {
          first: tab(0),
          see: '#gBody',
          title: 'Colour and surface',
          below: true,
          text: 'Choose a plain colour, a blend, a texture or your own picture, then change its colours. You see it on the box right away.',
          task: 'Click “Texture” or “Colour”.',
          start: () => JSON.stringify(box()),
          done: (s) => JSON.stringify(box()) !== s,
        },
        { see: '#gUndo,#gRedo', title: 'Changed your mind?', text: 'Undo takes back up to 100 steps, also with Ctrl+Z.' },
        {
          first: () => document.querySelector('#gxParts [data-p]')?.click(),
          see: '#gxTabs',
          title: 'More tools for a side',
          text: 'Layers adds text, icons, pictures and a brush. Effects changes shine and wear. Designs gives the whole box one colour and saves your designs.',
        },
        {
          see: '#gSave',
          title: 'Download',
          text: '“Download” saves this item. “Download my items” saves everything you changed in one file.',
        },
      ],
    },
    {
      name: 'Drop zones',
      about: 'Take out the diamond, change sign and frame',
      steps: [
        {
          first: page('zones'),
          see: '#gxParts',
          title: 'Six zones',
          text: 'Gold and the five supplies. Choose the one you want to change in this row.',
        },
        {
          first: all(
            () => document.querySelector('#gxParts [data-item="z/gold"]')?.click(),
            () => wait(350),
            tab(0),
            () => {
              if (box()?.z?.mid === 'none') E('zNone').click();
            },
          ),
          see: '#zNone',
          title: 'Remove the middle',
          text: 'One click takes the sign out. The frame stays, and the same button brings the sign back.',
          task: 'Click “Remove the diamond”.',
          done: () => box()?.z?.mid === 'none',
        },
        {
          see: '#gBody section:nth-of-type(1)',
          title: 'Or put in something else',
          text: 'Choose another sign, your own text or a picture. Then set colour, size, turn and place.',
          task: 'Click “Sign”.',
          done: () => box()?.z?.mid === 'other',
        },
        { see: '#gBody section:nth-of-type(2)', title: 'The frame', text: 'Keep it, remove it, or use one of 14 others.' },
        {
          see: '#gBody section:nth-of-type(5)',
          title: 'What it does in the battle',
          text: 'Size, movement, a light beam, and how long until the next box. A bigger zone is easier to reach.',
        },
        { see: '#zAll', title: 'The same for all', text: 'This gives all six zones the same look. Each keeps its own colour.' },
      ],
    },
    {
      name: 'Tanks and flags',
      about: 'Turrets, hulls, parachute and more',
      steps: [
        {
          first: page('turrets'),
          see: '#gxPick',
          title: 'Choose turret and version',
          text: 'Pick the turret and its version. “Show the whole tank” puts it on your hull.',
        },
        {
          see: '#gxBox',
          title: 'Works like the Gold Box',
          text: 'Click a part to choose it, then use the same tools: surface, layers, effects and designs.',
        },
        {
          first: page('hulls'),
          see: '#gBody',
          title: 'Paint and own colours',
          text: 'A game paint covers turret and hull together. On top of it you can change single parts.',
        },
        {
          first: page('extras'),
          see: '#gxParts',
          title: 'Parachute, flags and tree',
          text: 'These have their own page. “More items” holds mines, balls and other things from the game.',
        },
      ],
    },
    {
      name: 'Paints',
      about: 'Try the paints of the game on your tank',
      steps: [
        {
          first: page('paints'),
          see: '#pn',
          title: 'All game paints',
          text: 'Click a paint and your tank wears it at once.',
          task: 'Click any paint.',
          start: () => W.garage.paint,
          done: (s) => W.garage.paint !== s,
        },
        { see: '#pn .find', title: 'Find one quickly', text: 'Search by name or show one kind only. The button saves all paint pictures.' },
        {
          see: '#pnMake',
          title: 'Design your own tank',
          text: 'Pick an event theme or start with your own picture. Then change the metal, add 3D objects, decorate the trees and edit the garage card.',
        },
        {
          see: '#pnMake',
          title: 'Give it a name',
          text: 'Save paint keeps it under My paints, with the name you type. Final picture makes one big image of your tank to share.',
        },
        {
          see: '#psPlay',
          title: 'Make a poster or a video',
          text: 'Your finished tank stands in a real scene: snow, fireworks, lights and your own words. Pick an event, change what you like and save a picture, a video or a GIF.',
          go: page('poster'),
        },
        { see: '#pnGo', title: 'Take it for a drive', text: 'This opens the battle with your tank in this paint.' },
      ],
    },
    {
      name: 'Battle',
      about: 'Drive, aim, shoot and catch Gold Boxes',
      steps: [
        {
          first: async () => {
            await drive();
            if (!B.paused || E('btMenu').kind !== 'start') {
              B.menu('start');
            }
          },
          see: '.btModes',
          title: 'Four kinds of battle',
          text: 'Gold hunt, tank battle, flag run, and free drive without enemies. Everything you designed is on the map.',
        },
        {
          see: '.btCard',
          title: 'Make it easier or harder',
          text: 'Choose how many enemies, how good they are, how long it lasts, and if you aim with the mouse or with keys.',
        },
        {
          first: practice(0),
          see: '#btStage',
          touch: '#btStick',
          title: 'Drive',
          text: 'W and S go forward and back, A and D turn. On a phone, use the round stick.',
          task: 'Drive forward a little.',
          start: () => [B.state.me.x, B.state.me.y],
          done: (s) => Math.hypot(B.state.me.x - s[0], B.state.me.y - s[1]) > 500,
        },
        {
          see: '#btStage',
          touch: '#btFire',
          title: 'Aim and shoot',
          text: 'Move the mouse to aim, or drag on the picture. Z and X turn the turret too. Click or press Space to shoot. The ring around the sight shows when the next shot is ready.',
          task: 'Fire one shot.',
          start: () => B.state.me.shots || 0,
          done: (s) => (B.state.me.shots || 0) > s,
        },
        {
          see: '#btGold',
          title: 'Call a Gold Box',
          text: 'A yellow marker shows the way to the golden zone. In a battle the others want it too.',
          task: 'Click this button or press G.',
          done: () => B.state.goldState !== 'wait' || B.state.golds > 0,
        },
        {
          see: '#btTop',
          title: 'Health and prizes',
          text: 'Your health, crystals, Gold Boxes, tanks destroyed and flags. Boxes on the ground repair you or give 30 seconds of nitro, double damage or double armor.',
        },
        {
          see: '#btMap',
          title: 'The map',
          text: 'You are the white arrow. Red arrows are enemies, yellow is the golden zone, the small colours are supplies. Click the map or press M to see all of it.',
        },
        { see: '#btPause', title: 'Pause and scores', text: 'Menu or Esc pauses the battle. Hold Tab to see the scores.' },
      ],
    },
  ];
  const tour = E('tour'),
    card = E('tourCard'),
    hole = E('tourHole'),
    mk2 = (t, a = {}, ...k) => {
      const e = document.createElement(t);
      for (const [n, v] of Object.entries(a)) n in e ? (e[n] = v) : e.setAttribute(n, v);
      e.append(...k.flat().filter(Boolean));
      return e;
    };
  let ch = -1,
    st = 0,
    mark,
    ok = false,
    ready2 = false,
    timer = 0,
    no = 0,
    was = null,
    doneList = new Set((get('event-box-guide') || '').split(',').filter(Boolean).map(Number)),
    from = null;
  const targets = (s) => {
    const q = s.touch && matchMedia('(pointer:coarse)').matches ? s.touch : s.see,
      l = q
        ? [...document.querySelectorAll(q)].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && r.height;
          })
        : [];
    return l;
  };
  function put2() {
    // light up the target and find a free place for the card
    if (tour.hidden) return;
    const w = innerWidth,
      h = innerHeight,
      c = card.getBoundingClientRect(),
      s = ch < 0 ? null : CH[ch].steps[st],
      l = s ? targets(s) : [];
    if (!l.length) {
      hole.className = 'off';
      Object.assign(hole.style, { left: w / 2 + 'px', top: h / 2 + 'px', width: 0, height: 0 });
      card.style.left = (w - c.width) / 2 + 'px';
      card.style.top = Math.max(12, (h - c.height) / 2) + 'px';
      return;
    }
    hole.className = '';
    const r = l
        .map((e) => e.getBoundingClientRect())
        .reduce((a, b) => ({
          left: Math.min(a.left, b.left),
          top: Math.min(a.top, b.top),
          right: Math.max(a.right, b.right),
          bottom: Math.max(a.bottom, b.bottom),
        })),
      L = Math.max(4, r.left - 6),
      t = Math.max(4, r.top - 6),
      R = Math.min(w - 4, r.right + 6),
      b = Math.min(h - 4, r.bottom + 6);
    Object.assign(hole.style, { left: L + 'px', top: t + 'px', width: Math.max(0, R - L) + 'px', height: Math.max(0, b - t) + 'px' });
    const g = 16,
      spots = [
        [R + g, t],
        [L - g - c.width, t],
        [L, b + g],
        [L, t - g - c.height],
        [R - c.width - 14, b - c.height - 14],
      ],
      free = [w - R - g >= c.width + 8, L - g >= c.width + 8, h - b - g >= c.height + 8, t - g >= c.height + 8, true];
    const i = s.below && free[2] ? 2 : free.indexOf(true);
    let [x, y] = spots[i];
    if (i === 4 && w < 700) {
      x = 12;
      y = (t + b) / 2 > h / 2 ? 12 : h - c.height - 12;
    }
    card.style.left = clamp(x, 12, Math.max(12, w - c.width - 12)) + 'px';
    card.style.top = clamp(y, 12, Math.max(12, h - c.height - 12)) + 'px';
  }
  function list() {
    ch = -1;
    tour.className = 'list';
    const n = CH.length;
    card.replaceChildren(
      x(),
      mk2('h2', { textContent: 'How to use' }),
      mk2('p', { textContent: 'Short lessons where you try things yourself. Your own designs are put back at the end of each one.' }),
      mk2(
        'div',
        { id: 'tourList' },
        CH.map((c, i) =>
          mk2(
            'button',
            { className: doneList.has(i) ? 'done' : '', onclick: () => start(i) },
            mk2('i', { textContent: doneList.has(i) ? '✓' : i + 1 }),
            mk2('b', { textContent: c.name }),
            mk2('small', { textContent: c.about }),
          ),
        ),
      ),
      mk2(
        'div',
        { className: 'tourFoot' },
        mk2('small', { textContent: `${doneList.size} of ${n} lessons done` }),
        mk2('button', {
          textContent: doneList.size === n ? 'Start from the beginning' : doneList.size ? 'Go on' : 'Start',
          className: 'go',
          onclick: () => {
            const i = CH.findIndex((_, k) => !doneList.has(k));
            start(Math.max(0, i));
          },
        }),
      ),
    );
    put2();
    card.focus({ preventScroll: true });
  }
  const x = () => mk2('button', { id: 'tourX', textContent: '✕', title: 'Close', ariaLabel: 'Close', onclick: () => shut() });
  async function start(i) {
    await giveBack();
    was = await W.keepSafe();
    ch = i;
    st = 0;
    await show();
  }
  async function giveBack() {
    if (!was) return;
    const w = was;
    was = null;
    await W.putBack(w);
  }
  async function show() {
    const me = ++no,
      c = CH[ch],
      s = c.steps[st];
    ready2 = false;
    ok = !s.task;
    try {
      await s.first?.();
    } catch (e) {
      console.warn(e);
    }
    await wait(60);
    if (me !== no) return;
    targets(s)[0]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    mark = s.start?.();
    if (s.task && s.done(mark)) ok = true;
    tour.className = s.task ? (ok ? 'free' : 'try') : '';
    const last = st === c.steps.length - 1;
    card.replaceChildren(
      ...[
        x(),
        mk2('h2', { textContent: s.title }),
        mk2('p', { textContent: s.text }),
        s.task && mk2('p', { id: 'tourTry', textContent: s.task, className: ok ? 'done' : '' }),
        mk2('div', { className: 'tourBar' }, mk2('i', { style: `width:${((st + 1) / c.steps.length) * 100}%` })),
        mk2(
          'div',
          { className: 'tourFoot' },
          mk2('small', { textContent: `Step ${st + 1} of ${c.steps.length}` }),
          mk2('button', {
            textContent: 'Back',
            onclick: () => {
              if (st) {
                st--;
                show();
              } else leave();
            },
          }),
          mk2('button', {
            id: 'tourNext',
            className: 'go',
            textContent: last ? 'Finish lesson' : ok ? 'Next' : 'Skip',
            onclick: () => next(),
          }),
        ),
      ].filter(Boolean),
    );
    ready2 = true;
    put2();
    if (W.page === 'battle' && s.task) E('btGl').focus();
    else E('tourNext').focus({ preventScroll: true });
  }
  async function leave() {
    no++;
    await giveBack();
    list();
  }
  async function next() {
    if (st < CH[ch].steps.length - 1) {
      st++;
      return show();
    }
    doneList.add(ch);
    put('event-box-guide', [...doneList].join());
    await leave();
  }
  function look() {
    if (tour.hidden) return;
    if (ch >= 0 && ready2) {
      const s = CH[ch].steps[st];
      let d = false;
      if (!ok && E('tourTry'))
        try {
          d = s.done(mark);
        } catch {}
      if (d) {
        ok = true;
        tour.className = 'free';
        E('tourTry').classList.add('done');
        E('tourNext').textContent = st === CH[ch].steps.length - 1 ? 'Finish lesson' : 'Next';
        const f = document.activeElement;
        if (!f || f === document.body || f.closest('#tour')) E('tourNext').focus({ preventScroll: true });
      }
    }
    put2();
  }
  function openTour() {
    from = W.page;
    E('how').classList.remove('new');
    put('event-box-guide-seen', '1');
    tour.hidden = false;
    if (W.page === 'battle' && !B.paused) B.menu('pause');
    clearInterval(timer);
    timer = setInterval(look, 180);
    list();
  }
  async function shut() {
    no++;
    clearInterval(timer);
    tour.hidden = true;
    await giveBack();
    if (W.page !== from) W.go(from);
    else if (from === 'battle') B.menu(B.state?.over ? 'over' : 'start');
    E('how').focus();
  }
  E('how').onclick = openTour;
  if (!get('event-box-guide-seen')) E('how').classList.add('new');
  addEventListener('resize', put2);
  addEventListener(
    'keydown',
    (e) => {
      if (tour.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        shut();
      }
    },
    true,
  );
  tour.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !tour.classList.contains('try')) {
      const l = [...card.querySelectorAll('button')],
        i = l.indexOf(document.activeElement);
      e.preventDefault();
      l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
    }
  });
  studio.guide = {
    open: openTour,
    get state() {
      return { ch, st, ok, open: !tour.hidden, ready: ready2, chapters: CH.map((c) => c.steps.length) };
    },
  };
})();
