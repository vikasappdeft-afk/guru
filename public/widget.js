// Guru widget. Add to any page:
//   <script src="https://guru.example.com/widget.js" data-site="your-site-id" defer></script>
(() => {
  const script = document.currentScript;
  const api = new URL('/api/ask', script.src).href;

  const root = document.createElement('div');
  root.attachShadow({ mode: 'open' }).innerHTML = `
    <style>
      :host { all: initial; }
      button.open { position: fixed; right: 20px; bottom: 20px; border: 0; border-radius: 999px; padding: 12px 18px;
        background: #1f2a44; color: #fff; font: 600 14px system-ui; cursor: pointer; box-shadow: 0 4px 16px #0003; }
      .panel { position: fixed; right: 20px; bottom: 76px; width: min(360px, calc(100vw - 40px)); max-height: 70vh;
        display: none; flex-direction: column; background: #fff; border-radius: 12px; box-shadow: 0 8px 32px #0003;
        font: 14px/1.45 system-ui; color: #1a1a1a; overflow: hidden; }
      .panel.on { display: flex; }
      .log { padding: 12px; overflow-y: auto; flex: 1; }
      .msg { margin: 6px 0; padding: 8px 10px; border-radius: 8px; max-width: 85%; }
      .me { background: #e8edf7; margin-left: auto; }
      .bot { background: #f4f4f4; }
      .bot a { color: #1f4fa8; }
      form { display: flex; border-top: 1px solid #eee; }
      input { flex: 1; border: 0; padding: 12px; font: inherit; outline: none; }
      form button { border: 0; background: none; padding: 0 14px; font: 600 14px system-ui; color: #1f2a44; cursor: pointer; }
    </style>
    <div class="panel" role="dialog" aria-label="Ask a question">
      <div class="log" aria-live="polite"></div>
      <form><input aria-label="Your question" placeholder="Ask a question" maxlength="500"><button>Send</button></form>
    </div>
    <button class="open" aria-expanded="false">Ask us</button>`;
  document.body.appendChild(root);

  const $ = (s) => root.shadowRoot.querySelector(s);
  const panel = $('.panel'), log = $('.log'), input = $('input'), open = $('button.open');

  open.addEventListener('click', () => {
    const on = panel.classList.toggle('on');
    open.setAttribute('aria-expanded', String(on));
    if (on) input.focus();
  });

  function add(cls, text, sources = []) {
    const div = document.createElement('div');
    div.className = `msg ${cls}`;
    div.textContent = text;
    for (const s of sources) {
      const a = document.createElement('a');
      a.href = s.url;
      a.textContent = s.title;
      a.target = '_blank';
      a.rel = 'noopener';
      div.append(document.createElement('br'), a);
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    input.value = '';
    add('me', question);
    try {
      const res = await fetch(api, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, site: script.dataset.site }),
      });
      const data = await res.json();
      add('bot', data.text ?? 'Sorry, something went wrong.', data.sources ?? []);
    } catch {
      add('bot', 'Sorry, I could not reach the server. Please try again.');
    }
  });
})();
