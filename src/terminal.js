/* An interactive console. Toggle with ` / ~ or the button. Type `help`.
   It drives the live scene through the small `api` passed in from app.js. */
export function createTerminal(api) {
  const root = document.createElement('div');
  root.className = 'term';
  root.innerHTML = `
    <div class="term-bar"><b>maaz@signal</b><span>:~</span><em>observe.sh</em><button class="term-x" aria-label="Close console">×</button></div>
    <div class="term-out" id="term-out"></div>
    <div class="term-in"><span class="term-ps">maaz@signal:~$</span><input id="term-cmd" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Console input" /></div>`;
  document.body.appendChild(root);
  const out = root.querySelector('#term-out');
  const input = root.querySelector('#term-cmd');

  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const print = (html, cls = '') => { const d = document.createElement('div'); d.className = 'term-line ' + cls; d.innerHTML = html; out.appendChild(d); out.scrollTop = out.scrollHeight; return d; };
  const type = async (text, cls = '') => {                       // print, revealing char by char
    const d = print('', cls); const s = esc(text);
    for (let i = 0; i <= s.length; i += 3) { d.innerHTML = s.slice(0, i); out.scrollTop = out.scrollHeight; await new Promise(r => setTimeout(r, 6)); }
    d.innerHTML = s;
  };

  let open = false, history = [], hi = 0, busy = false;
  const setOpen = v => {
    open = v; root.classList.toggle('on', v);
    if (v) { input.focus(); if (!out.childElementCount) boot(); } else input.blur();
  };

  async function boot() {
    await type('SIGNAL terminal v2.6 — type `help` for commands.', 'muted');
    print('&nbsp;');
  }

  const scenes = api.scenes;
  const link = (label, href) => href && href !== '#' ? `<a href="${href}" target="_blank" rel="noopener">${label}</a>` : `${label} <span class="muted">(not set yet)</span>`;

  const commands = {
    help() {
      print('<span class="muted">available commands</span>');
      [['help', 'this list'], ['whoami', 'who is this'], ['ls', 'list scenes'],
       ['goto <scene>', 'travel to a scene (name or number)'], ['cat <scene>', 'read a scene'],
       ['projects', 'list projects'], ['contact', 'show links'], ['sound', 'toggle sound'],
       ['strike', 'call down lightning'], ['world <cyber|utopia>', 'switch reality'],
       ['fps', 'current frame rate'], ['clear', 'clear console'], ['exit', 'close console']
      ].forEach(([c, d]) => print(`  <b>${c.padEnd(20).replace(/ /g, '&nbsp;')}</b><span class="muted">${d}</span>`));
    },
    whoami() {
      type('Mohammed Maaz — observability engineer by day, ML learner and philosophy reader by night.');
      type('I find order in chaos: logs, metrics, traces, loss surfaces, and the occasional existential question.', 'muted');
    },
    ls() { scenes.forEach((s, i) => print(`  <b>${i}</b>&nbsp;&nbsp;${esc(s)}`)); },
    goto(arg) {
      const i = resolve(arg); if (i < 0) return print(`goto: no such scene: ${esc(arg || '')}`, 'err');
      api.go(i); print(`travelling to <b>${esc(scenes[i])}</b>…`, 'ok');
    },
    cd(arg) { return this.goto(arg); },
    cat(arg) {
      const i = resolve(arg); if (i < 0) return print(`cat: ${esc(arg || '')}: no such scene`, 'err');
      print(`<b>${esc(scenes[i])}</b>`); type(api.info(i), 'muted');
    },
    projects() { api.projects.forEach((p, i) => print(`  <b>0${i + 1}</b>&nbsp;&nbsp;${esc(p)}`)); print('<span class="muted">(open the Projects scene for links)</span>'); },
    contact() {
      print('  email&nbsp;&nbsp;&nbsp;&nbsp;' + link(api.contact.email, api.contact.email ? 'mailto:' + api.contact.email : '#'));
      print('  github&nbsp;&nbsp;&nbsp;' + link(api.contact.github, api.contact.github));
      print('  linkedin&nbsp;' + link(api.contact.linkedin, api.contact.linkedin));
    },
    sound() { const on = api.toggleSound(); print(`sound ${on ? 'on' : 'off'}`, 'ok'); },
    strike() { api.strike(); print('⚡ incoming.', 'ok'); },
    singularity() { api.singularity(); print('▲ initiating singularity… hold on.', 'ok'); },
    world(arg) {
      const w = (arg || '').toLowerCase();
      if (w !== 'cyber' && w !== 'utopia') return print('world: choose <b>cyber</b> or <b>utopia</b>', 'err');
      print(`shifting reality → ${w}…`, 'ok'); const u = new URL(location.href); u.searchParams.set('world', w); setTimeout(() => location.href = u, 500);
    },
    fps() { print(`${api.fps()} fps`, 'ok'); },
    clear() { out.innerHTML = ''; },
    exit() { setOpen(false); },
    sudo() { print('nice try. you already have root here — this is your portfolio.', 'muted'); },
    matrix() { api.strike(); print('wake up, Neo… the telemetry has you.', 'ok'); },
    coffee() { print("I'm a teapot. ☕ (HTTP 418)", 'muted'); },
    42() { print('the answer. still working on the question.', 'muted'); },
    'rm'() { print('rm: refusing to delete the universe. (phew)', 'err'); },
  };
  commands['rm -rf /'] = commands['rm'];

  function resolve(arg) {
    if (!arg) return -1;
    if (/^\d+$/.test(arg)) { const n = +arg; return n >= 0 && n < scenes.length ? n : -1; }
    const a = arg.toLowerCase();
    return scenes.findIndex(s => s.toLowerCase().includes(a));
  }

  async function run(raw) {
    const line = raw.trim();
    print(`<span class="term-ps">maaz@signal:~$</span> ${esc(raw)}`, 'echo');
    if (!line) return;
    history.push(line); hi = history.length;
    const full = line.toLowerCase();
    if (commands[full]) return void commands[full]('');          // multi-word matches like "rm -rf /"
    const [cmd, ...rest] = line.split(/\s+/);
    const fn = commands[cmd.toLowerCase()];
    if (fn) { busy = true; try { await fn.call(commands, rest.join(' ')); } finally { busy = false; } }
    else print(`${esc(cmd)}: command not found — try <b>help</b>`, 'err');
  }

  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' && !busy) { const v = input.value; input.value = ''; run(v); }
    else if (e.key === 'ArrowUp') { if (hi > 0) input.value = history[--hi] || ''; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { hi = Math.min(history.length, hi + 1); input.value = history[hi] || ''; e.preventDefault(); }
    else if (e.key === 'Escape') setOpen(false);
  });
  root.querySelector('.term-x').addEventListener('click', () => setOpen(false));
  addEventListener('keydown', e => {
    if ((e.key === '`' || e.key === '~') && !e.repeat) { e.preventDefault(); setOpen(!open); }
  });

  if (location.search.includes('console')) setOpen(true);
  return { toggle: () => setOpen(!open), isOpen: () => open, run };
}
