// Terminal interativo do topo. Usa `idioma` e `poucoMovimento` do main.js e os textos de TERM (scripts/textos.js).
//   - Ao aparecer na tela: digita "neofetch" e mostra quem sou eu.
//   - Botões (atalhos e barra lateral) e comandos digitados: print kr.gcode, bifrost route, atlas, ls, cat, cd, help, clear.
//   - A saída é visual (aria-hidden); o resumo de cada comando vai para #terminal-status (leitor de tela).
//   - Animações só rodam com o terminal na tela; com "menos movimento" mostram direto o quadro final.

const terminal = document.getElementById('terminal');
const terminalEntrada = document.getElementById('comando');
const terminalStatus = document.getElementById('terminal-status');
const temMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

const ARTE = [
  '██╗  ██╗██████╗ ',
  '██║ ██╔╝██╔══██╗',
  '█████╔╝ ██████╔╝',
  '██╔═██╗ ██╔══██╗',
  '██║  ██╗██║  ██║',
  '╚═╝  ╚═╝╚═╝  ╚═╝',
];
const COMANDOS = ['help', 'ajuda', 'neofetch', 'print kr.gcode', 'imprimir', 'bifrost route', 'atlas', 'ls', 'cat bifrost', 'cat atlas', 'cat camara-7', 'cat acervo', 'cd about', 'cd projects', 'cd contact', 'cd sobre', 'cd projetos', 'cd contato', 'clear', 'limpar'];

const inicioVisita = Date.now();
let terminalVisto = false;
let terminalNaTela = false;
let animacao = null; // a animação em curso (impressão, rota, Atlas): parar() antes de começar outra
let digitando = null;
const historico = [];
let posHistorico = 0;

const tx = () => TERM[idioma];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const esperar = (ms) => new Promise((r) => (digitando = setTimeout(r, ms)));

function tempoNoAr() {
  const s = Math.floor((Date.now() - inicioVisita) / 1000);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}
function avisar(texto) {
  terminalStatus.textContent = '';
  requestAnimationFrame(() => (terminalStatus.textContent = texto));
}

// ---------- Saída ----------
// Cada comando vira um bloco: a linha do prompt e a resposta. Guarda só os últimos blocos.
function novoBloco(comando) {
  const bloco = document.createElement('div');
  bloco.className = 't-bloco';
  bloco.innerHTML = `<span class="t-linha"><span class="t-prompt">$</span> ${esc(comando)}</span><div class="t-saida-bloco"></div>`;
  terminal.append(bloco);
  while (terminal.children.length > 6) terminal.firstElementChild.remove();
  return bloco.lastElementChild;
}
function rolarFim() {
  const pre = terminal.parentElement;
  pre.scrollTop = pre.scrollHeight;
}
// Botões e links dentro da saída: atalho para o mouse (o teclado usa o campo e os botões de baixo).
function botaoCmd(cmd, texto = cmd) {
  return `<button type="button" class="t-cmd" data-cmd="${esc(cmd)}" tabindex="-1">${esc(texto)}</button>`;
}
function link(texto, alvo) {
  if (alvo.startsWith('cmd:')) return botaoCmd(alvo.slice(4), `→ ${texto}`);
  return `<a class="t-link" href="${alvo}" target="_blank" rel="noreferrer" tabindex="-1">→ ${esc(texto)} ↗</a>`;
}

// ---------- Comandos ----------
function neofetch(saida) {
  const campos = tx().neofetch;
  const largura = Math.max(...campos.map(([r]) => r.length)) + 2;
  const info = [
    '<span class="nf-l"><span class="nf-usuario">kerlon</span>@<span class="nf-host">portfolio</span></span>',
    `<span class="nf-l nf-traco">${'─'.repeat(16)}</span>`,
    ...campos.map(([r, v]) => {
      const valor = esc(v).replace('{tempo}', `<span class="nf-tempo">${tempoNoAr()}</span>`);
      return `<span class="nf-l nf-campo" style="--rotulo: ${largura}ch"><span class="nf-rotulo">${esc(r)}:</span><span>${valor}</span></span>`;
    }),
    '<span class="nf-l nf-cores"><i></i><i></i><i></i><i></i><i></i><i></i></span>',
  ];
  const arte = [...ARTE, '', '   ((( • )))    '].map((l) => `<span class="nf-l">${l || ' '}</span>`);
  saida.innerHTML = `<span class="nf"><span class="nf-arte">${arte.join('')}</span><span class="nf-info">${info.join('')}</span></span><span class="t-dica">${tx().dica}</span>`;
  const linhas = saida.querySelectorAll('.nf-l');
  if (poucoMovimento) linhas.forEach((l) => l.classList.add('on'));
  else {
    [saida.querySelectorAll('.nf-arte .nf-l'), saida.querySelectorAll('.nf-info .nf-l')].forEach((grupo) =>
      grupo.forEach((l, i) => setTimeout(() => l.classList.add('on'), 40 + i * 55)),
    );
  }
  avisar(tx().neofetch.map(([r, v]) => `${r}: ${v.replace('{tempo}', tempoNoAr())}`).join('. '));
}

function ajuda(saida) {
  const t = tx();
  const itens = t.ajuda.map(([c, d]) => `<span class="t-ajuda">${botaoCmd(c)}<span>${esc(d)}</span></span>`).join('');
  saida.innerHTML = `<span class="t-titulo">${t.ajudaTitulo}</span>${itens}<span class="t-dica">${t.teclas}</span>`;
  avisar(t.ajuda.map(([c, d]) => `${c}: ${d}`).join('. '));
}

function listar(saida) {
  const nomes = Object.keys(tx().projetos);
  saida.innerHTML = `<span class="t-titulo">${tx().lsTitulo}</span><span class="t-ls">${nomes.map((n) => botaoCmd(`cat ${n}`, `${n}/`)).join('')}</span>`;
  avisar(nomes.join(', '));
}

function mostrarProjeto(saida, nome) {
  const p = tx().projetos[nome];
  if (!p) return naoAchei(saida, `cat ${nome}`);
  saida.innerHTML = `<span class="t-titulo">${esc(p.titulo)}</span><span class="t-texto">${esc(p.texto)}</span><span class="t-links">${p.links.map(([t, a]) => link(t, a)).join('')}</span>`;
  avisar(`${p.titulo}. ${p.texto}`);
}

function irPara(saida, secao) {
  const t = tx();
  const alvo = t.secoes[secao] || TERM.en.secoes[secao] || TERM.pt.secoes[secao];
  if (!alvo) return naoAchei(saida, `cd ${secao}`);
  saida.innerHTML = `<span class="t-texto">${esc(t.indo.replace('{s}', secao))}</span>`;
  // Clicar no link do menu reaproveita a rolagem suave e o foco do movimento.js.
  setTimeout(() => document.querySelector(`.barra nav a[href="${alvo}"]`)?.click(), 300);
}

function naoAchei(saida, c) {
  saida.innerHTML = `<span class="t-erro">${tx().naoAchei.replace('{c}', esc(c))}</span>`;
  avisar(tx().naoAchei.replace('{c}', c).replace(/<\/?b>/g, ''));
}

// Impressão 3D: a arte KR sobe camada por camada (de baixo para cima, como na impressora), com o bico passando.
function imprimir(saida) {
  const t = tx().impressao;
  const altura = ARTE.length;
  const largura = ARTE[0].length;
  const passo = 4; // o bico anda 4 colunas por quadro
  saida.innerHTML = `<span class="t-titulo t-3d">${t.titulo}</span><span class="t-impressao"></span><span class="t-progresso"></span><span class="t-final"></span>`;
  const mesa = saida.querySelector('.t-impressao');
  const barra = saida.querySelector('.t-progresso');
  const final = saida.querySelector('.t-final');
  const total = altura * Math.ceil(largura / passo);
  let quadro = 0;

  function desenhar(q) {
    const camadaAtual = Math.min(altura, Math.floor(q / Math.ceil(largura / passo))); // camadas completas
    const coluna = (q % Math.ceil(largura / passo)) * passo;
    const linhas = [];
    for (let r = 0; r < altura; r++) {
      const deBaixo = altura - 1 - r; // a camada 0 é a de baixo
      let texto = '';
      if (deBaixo < camadaAtual) texto = ARTE[r];
      else if (deBaixo === camadaAtual && q < total) texto = ARTE[r].slice(0, coluna + passo).padEnd(largura, ' ');
      else texto = ' '.repeat(largura);
      linhas.push(texto);
    }
    // O bico fica na linha de cima da camada que está sendo impressa.
    const linhaBico = q < total ? altura - 1 - camadaAtual - 1 : -1;
    const bico = q < total ? ' '.repeat(Math.min(largura - 1, coluna + passo - 1)) + '▼' : '';
    const html = linhas.map((l, r) => (r === linhaBico ? `<span class="t-bico">${bico.padEnd(largura, ' ')}</span>` : esc(l)));
    if (linhaBico < 0 && q < total) html.unshift(`<span class="t-bico">${bico}</span>`);
    else if (q >= total) html.unshift(' ');
    mesa.innerHTML = `${html.join('\n')}\n${'▔'.repeat(largura + 2)}`;
    const pct = Math.round((Math.min(q, total) / total) * 100);
    const cheio = Math.round(pct / 5);
    rolarFim();
    barra.textContent = `${t.camada} ${Math.min(altura, camadaAtual + (q < total ? 1 : 0))}/${altura}  ${'▓'.repeat(cheio)}${'░'.repeat(20 - cheio)} ${pct}%`;
  }
  function terminar() {
    desenhar(total);
    final.innerHTML = `<span class="t-ok">${t.pronto}</span>\n<span class="t-texto">${esc(t.texto)}</span>`;
    avisar(t.status);
    rolarFim();
  }
  if (poucoMovimento) return terminar();
  const id = setInterval(() => {
    if (!terminalNaTela) return;
    desenhar(quadro);
    quadro += 1;
    if (quadro > total) {
      clearInterval(id);
      animacao = null;
      terminar();
    }
  }, 70);
  animacao = { parar: () => clearInterval(id) };
}

// Rota do Bifrost: um pacote de cada sensor anda pelo fio até o gateway e o Raspberry Pi.
function rota(saida) {
  const t = tx().rota;
  const grade = ['ESP-NOW ─┐', 'LoRa ────┼▶[gateway]▶[Raspberry Pi]▶✓', 'MQTT ────┘'];
  const juncao = grade[1].indexOf('┼');
  const cores = ['p-indigo', 'p-ciano', 'p-ambar'];
  // Caminho de cada pacote: anda na sua linha até a junção; desce/sobe até a linha do meio; segue até o fim.
  const caminhos = grade.map((linha, r) => {
    const pontos = [];
    for (let c = linha.search(/[─┼]/); c <= juncao; c++) pontos.push([r, c]);
    if (r !== 1) pontos.push([1, juncao]);
    for (let c = juncao + 1; c < grade[1].length - 1; c++) pontos.push([1, c]);
    return pontos;
  });
  saida.innerHTML = `<span class="t-titulo">${t.titulo}</span><span class="t-rota"></span><span class="t-final"></span>`;
  const quadro = saida.querySelector('.t-rota');
  const final = saida.querySelector('.t-final');
  const marcar = (r, c) => {
    const linhas = grade.map((l) => [...l].map(esc));
    if (r !== null) linhas[r][c] = `<span class="t-pacote">●</span>`;
    return linhas.map((l) => l.join('')).join('\n');
  };
  function terminar() {
    quadro.innerHTML = marcar(null);
    final.innerHTML = `<span class="t-texto">${esc(t.texto)}</span>\n${botaoCmd('cat bifrost', '→ cat bifrost')}`;
    avisar(t.status);
    rolarFim();
  }
  if (poucoMovimento) return terminar();
  let p = 0;
  let i = 0;
  const id = setInterval(() => {
    if (!terminalNaTela) return;
    const [r, c] = caminhos[p][i];
    quadro.innerHTML = marcar(r, c);
    quadro.className = `t-rota ${cores[p]}`;
    rolarFim();
    i += 1;
    if (i >= caminhos[p].length) {
      i = 0;
      p += 1;
      if (p >= caminhos.length) {
        clearInterval(id);
        animacao = null;
        terminar();
      }
    }
  }, 45);
  animacao = { parar: () => clearInterval(id) };
}

// Rosto da Atlas: dois olhos arredondados que piscam e olham para o mouse (sem mouse, olham em volta sozinhos).
function atlas(saida) {
  const t = tx().atlas;
  const L = 24; // largura interna
  const A = 6; // altura interna
  saida.innerHTML = `<span class="t-atlas"></span><span class="t-fala">${esc(t.fala)}</span>\n<span class="t-dica">${esc(t.dica)}</span>`;
  const rosto = saida.querySelector('.t-atlas');
  let dx = 0;
  let dy = 0;
  let piscando = false;
  function desenhar() {
    const linhas = Array.from({ length: A }, () => Array(L).fill(' '));
    const olhos = [5, 15];
    olhos.forEach((x0) => {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const yy = 1 + dy + y;
          const xx = x0 + dx + x;
          if (piscando && y !== 2) continue;
          if (yy >= 0 && yy < A && xx >= 0 && xx < L) linhas[yy][xx] = piscando ? '▄' : '█';
        }
      }
    });
    rosto.textContent = `╭${'─'.repeat(L)}╮\n${linhas.map((l) => `│${l.join('')}│`).join('\n')}\n╰${'─'.repeat(L)}╯`;
  }
  desenhar();
  rolarFim();
  avisar(t.status);
  if (poucoMovimento) return;
  const olhar = (e) => {
    const r = rosto.getBoundingClientRect();
    const nx = (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2);
    const ny = (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2);
    const novoX = Math.max(-3, Math.min(3, Math.round(nx * 4)));
    const novoY = Math.max(-1, Math.min(1, Math.round(ny * 2)));
    if (novoX !== dx || novoY !== dy) {
      dx = novoX;
      dy = novoY;
      desenhar();
    }
  };
  let pisca = setInterval(() => {
    if (!terminalNaTela) return;
    piscando = true;
    desenhar();
    setTimeout(() => {
      piscando = false;
      desenhar();
    }, 140);
  }, 3200);
  let vaguear = null;
  if (temMouse) addEventListener('pointermove', olhar, { passive: true });
  else {
    vaguear = setInterval(() => {
      if (!terminalNaTela) return;
      dx = Math.round(Math.random() * 6 - 3);
      dy = Math.round(Math.random() * 2 - 1);
      desenhar();
    }, 1300);
  }
  animacao = {
    parar: () => {
      clearInterval(pisca);
      clearInterval(vaguear);
      removeEventListener('pointermove', olhar);
    },
  };
}

function executar(linha) {
  const comando = linha.trim().replace(/\s+/g, ' ');
  if (!comando) return;
  animacao?.parar();
  animacao = null;
  historico.push(comando);
  posHistorico = historico.length;
  const [nome, ...resto] = comando.toLowerCase().split(' ');
  const arg = resto.join(' ');
  if (nome === 'clear' || nome === 'limpar') {
    terminal.innerHTML = '';
    avisar('');
    return;
  }
  const saida = novoBloco(comando);
  if (nome === 'help' || nome === 'ajuda') ajuda(saida);
  else if (nome === 'neofetch') neofetch(saida);
  else if (nome === 'ls') listar(saida);
  else if (nome === 'cat' || nome === 'open') mostrarProjeto(saida, arg.replace(/\/$/, ''));
  else if (['bifrost', 'atlas', 'camara-7', 'acervo'].includes(nome) && !arg) {
    if (nome === 'atlas') atlas(saida);
    else mostrarProjeto(saida, nome);
  } else if (nome === 'bifrost' && arg === 'route') rota(saida);
  else if (nome === 'print' || nome === 'imprimir') imprimir(saida);
  else if (nome === 'atlas') atlas(saida);
  else if (nome === 'cd') irPara(saida, arg);
  else naoAchei(saida, comando);
  rolarFim();
}

// Um botão "digita" o comando no prompt (para ensinar o comando) e depois executa.
async function digitarEExecutar(comando) {
  clearTimeout(digitando);
  // Com "menos movimento", ou com a pessoa escrevendo no campo, executa direto (não mexe no que ela digitou).
  if (poucoMovimento || document.activeElement === terminalEntrada) {
    if (poucoMovimento && document.activeElement !== terminalEntrada) terminalEntrada.value = '';
    executar(comando);
    return;
  }
  for (let i = 1; i <= comando.length; i++) {
    terminalEntrada.value = comando.slice(0, i);
    await esperar(22);
  }
  await esperar(120);
  terminalEntrada.value = '';
  executar(comando);
}

// ---------- Eventos ----------
document.getElementById('terminal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = terminalEntrada.value;
  terminalEntrada.value = '';
  executar(v);
});
terminalEntrada.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (!historico.length) return;
    e.preventDefault();
    posHistorico = Math.max(0, Math.min(historico.length, posHistorico + (e.key === 'ArrowUp' ? -1 : 1)));
    terminalEntrada.value = historico[posHistorico] || '';
  } else if (e.key === 'Tab' && !e.shiftKey && terminalEntrada.value.trim()) {
    // Completa só quando há algo para completar; senão o Tab segue para o próximo controle (sem prender o foco).
    const v = terminalEntrada.value.toLowerCase();
    const opcoes = COMANDOS.filter((c) => c.startsWith(v) && c !== v);
    if (opcoes.length) {
      e.preventDefault();
      terminalEntrada.value = opcoes[0];
    }
  }
});
document.querySelector('.palco').addEventListener('click', (e) => {
  const alvo = e.target.closest('[data-cmd]');
  if (alvo) {
    e.preventDefault();
    document.querySelectorAll('.app-item').forEach((b) => b.classList.toggle('ativo', b === alvo));
    digitarEExecutar(alvo.dataset.cmd);
  } else if (e.target.closest('.terminal') && temMouse && !getSelection().toString()) {
    terminalEntrada.focus({ preventScroll: true });
  }
});

// O relógio do neofetch atualiza só com o terminal na tela.
setInterval(() => {
  if (!terminalNaTela) return;
  terminal.querySelectorAll('.nf-tempo').forEach((el) => (el.textContent = tempoNoAr()));
}, 1000);

// Chamado pelo main.js ao trocar de idioma (e aqui, na primeira vez que o terminal aparece).
function reiniciarTerminal() {
  animacao?.parar();
  animacao = null;
  clearTimeout(digitando);
  terminal.innerHTML = '';
  if (terminalVisto || poucoMovimento) digitarEExecutar('neofetch');
}

new IntersectionObserver(
  (entradas) => {
    terminalNaTela = entradas[0].isIntersecting;
    if (terminalNaTela && !terminalVisto) {
      terminalVisto = true;
      reiniciarTerminal();
    }
  },
  { threshold: 0.25 },
).observe(terminal.parentElement);
