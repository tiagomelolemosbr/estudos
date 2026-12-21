// Aba "Anotar". Só funciona no endereço privado (onde existe o app que guarda as anotações).
(async () => {
  const $ = (id) => document.getElementById(id);
  const privado = await fetch('/health', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => !!(d && d.ok)).catch(() => false);
  if (!privado) { $('conteudo').hidden = true; $('fora').hidden = false; $('sair').hidden = true; return; }

  const api = async (url, opts = {}) => {
    const r = await fetch(url, { ...opts, headers: { 'X-Requested-With': 'fetch', ...(opts.headers || {}) } });
    if (r.status === 401) { location.href = '/login'; throw new Error('sessão'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro || d.mensagem || 'Algo deu errado.');
    return d;
  };
  const post = (url, corpo = {}) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  };
  const aviso = (msg) => { const a = $('aviso'); a.textContent = msg; a.hidden = !msg; };

  // ---- anexos
  const anexos = [];
  const pintaAnexos = () => {
    const ul = $('anexos'); ul.replaceChildren();
    anexos.forEach((f, i) => ul.append(h('li', {}, `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB) `,
      h('button', { type: 'button', class: 'link', 'aria-label': `Tirar ${f.name}`, onclick: () => { anexos.splice(i, 1); pintaAnexos(); } }, 'tirar'))));
  };
  const addArquivos = (lista) => { for (const f of lista) anexos.push(f); pintaAnexos(); };
  $('foto').addEventListener('change', (e) => { addArquivos(e.target.files); e.target.value = ''; });
  $('arq').addEventListener('change', (e) => { addArquivos(e.target.files); e.target.value = ''; });

  // ---- ditado (onde o navegador permite)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  $('ditar').addEventListener('click', () => {
    if (!SR) { aviso('Este navegador não dita por aqui. Use o microfone do teclado do celular.'); return; }
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = false;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) {
        const t = $('texto'); t.value += (t.value && !t.value.endsWith(' ') && !t.value.endsWith('\n') ? ' ' : '') + e.results[i][0].transcript.trim();
      }
    };
    rec.onend = () => { rec = null; $('ditar').setAttribute('aria-pressed', 'false'); $('ditar').textContent = '🎤 Ditar'; };
    rec.start(); $('ditar').setAttribute('aria-pressed', 'true'); $('ditar').textContent = '⏹ Parar';
  });
  $('hora').addEventListener('click', () => {
    const t = $('texto'); const hh = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    t.value += (t.value && !t.value.endsWith('\n') ? '\n' : '') + `[${hh}] `; t.focus();
  });

  // ---- salvar
  $('salvar').addEventListener('click', async () => {
    const texto = $('texto').value.trim(); const titulo = $('titulo').value.trim();
    const links = $('links').value.split(/\s+/).map((x) => x.trim()).filter((x) => /^https?:\/\//i.test(x));
    if ($('links').value.trim() && !links.length) { aviso('Os links precisam começar com http:// ou https://.'); return; }
    if (!texto && !anexos.length && !links.length) { aviso('Escreva algo ou anexe um arquivo primeiro.'); return; }
    $('salvar').disabled = true; aviso('Salvando…');
    try {
      const it = await post('/api/items', { titulo, texto, links });
      for (const f of anexos) {
        await api(`/api/items/${it.id}/file?name=${encodeURIComponent(f.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: f });
      }
      const auto = $('auto').checked;
      if (auto) await post(`/api/items/${it.id}/processar`);
      $('texto').value = ''; $('titulo').value = ''; $('links').value = ''; anexos.length = 0; pintaAnexos();
      aviso(auto ? 'Salvo. O Claude está organizando.' : 'Salvo na caixa.');
      carregar();
    } catch (e) { aviso('Não salvou: ' + e.message + ' O que você escreveu continua aqui.'); }
    $('salvar').disabled = false;
  });

  // ---- caixa
  const ROT = { novo: 'novo', fila: 'na fila', processando: 'organizando…', pergunta: 'precisa de você', pronto: 'pronto · não publicado', publicado: 'publicado', erro: 'erro' };
  let timer = null;
  const acao = (iid, a, corpo) => post(`/api/items/${iid}/${a}`, corpo).then(carregar).catch((e) => aviso(e.message));

  const AVISO = {
    pronto: 'Descartar este item? A página criada por ele será desfeita e não vai para o site.',
    publicado: 'Este item já está no site. Descartar desfaz a página, e ela sai do site na próxima vez que você publicar. Continuar?',
  };
  const descartar = (it) => h('button', { type: 'button', class: 'link', onclick: () => { if (confirm(AVISO[it.status] || 'Descartar este item? Ele vai para a lixeira.')) acao(it.id, 'descartar'); } }, 'Descartar');

  const card = (it) => {
    const resp = h('input', { type: 'text', 'aria-label': 'Sua resposta', placeholder: 'Sua resposta' });
    return h('li', { class: 'it ' + it.status },
      h('div', { class: 'topo' }, h('strong', {}, it.titulo || (it.texto || '').slice(0, 60) || 'Sem título'), h('span', { class: 'chip' }, ROT[it.status] || it.status)),
      h('small', { class: 'soft' }, new Date(it.criado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })),
      ['pronto', 'publicado'].includes(it.status) ? h('p', {}, it.resumo || '', ' ', it.pagina ? h('a', { href: '../' + it.pagina.replace(/^\/+/, '') }, 'Abrir a página') : null) : null,
      ['pronto', 'publicado'].includes(it.status) && (it.conferir || []).length ? h('p', { class: 'soft' }, 'Para conferir: ', it.conferir.join('; ')) : null,
      (it.links || []).length ? h('p', { class: 'soft' }, 'Links: ', ...it.links.flatMap((u, i) => [i ? ' · ' : '', h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40))])) : null,
      it.status === 'pergunta' ? h('div', {}, h('p', {}, it.pergunta), resp, h('button', { type: 'button', class: 'sec', onclick: () => acao(it.id, 'processar', { resposta: resp.value }) }, 'Responder')) : null,
      it.status === 'erro' ? h('p', { class: 'erro' }, it.erro || 'Algo deu errado.') : null,
      ['novo', 'erro'].includes(it.status) ? h('div', { class: 'row' },
        h('button', { type: 'button', class: 'sec', onclick: () => acao(it.id, 'processar') }, 'Organizar'),
        descartar(it)) : null,
      ['pronto', 'publicado', 'pergunta'].includes(it.status) ? h('div', { class: 'row' }, descartar(it)) : null);
  };

  async function carregar() {
    clearTimeout(timer);
    try {
      const itens = await api('/api/items');
      const n = itens.filter((i) => i.status === 'pronto').length;
      $('publicar').textContent = n ? `Publicar no site (${n})` : 'Publicar no site';
      $('caixa').replaceChildren(...(itens.length ? itens.map(card) : [h('li', { class: 'soft' }, 'Nada na caixa ainda.')]));
      if (itens.some((i) => ['fila', 'processando'].includes(i.status))) timer = setTimeout(carregar, 4000);
    } catch (e) { /* sessão expirada já redireciona */ }
  }

  $('publicar').addEventListener('click', async () => {
    const m = $('pub-msg'); m.hidden = false; m.textContent = 'Publicando…'; $('publicar').disabled = true;
    try { m.textContent = (await post('/api/publicar')).mensagem; carregar(); } catch (e) { m.textContent = e.message; }
    $('publicar').disabled = false;
  });
  $('sair').addEventListener('click', async () => { await post('/logout').catch(() => {}); location.href = '/login'; });

  carregar();
})();
