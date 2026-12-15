// Terminal do topo: roda sozinho, em ciclo, sem interação. Usa `idioma` e `poucoMovimento` do main.js e TERM (textos.js).
//   neofetch → print kr.gcode (impressão 3D) → bifrost route → ssh atlas → recomeça.
//   Cada cena digita o comando, mostra a resposta animada e espera um pouco. A barra de status (tmux) marca a cena.
//   Só anda com o terminal na tela; com "menos movimento" mostra o neofetch parado.

const terminal = document.getElementById('terminal');
const caixaTerminal = terminal.parentElement;
const temMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

const ARTE = [
  '██╗  ██╗██████╗ ',
  '██║ ██╔╝██╔══██╗',
  '█████╔╝ ██████╔╝',
  '██╔═██╗ ██╔══██╗',
  '██║  ██╗██║  ██║',
  '╚═╝  ╚═╝╚═╝  ╚═╝',
];
const inicioVisita = Date.now();
let terminalVisto = false;
let terminalNaTela = false;
let rodada = 0; // muda a cada reinício: uma sequência antiga para sozinha
let pararCena = null;

const tx = () => TERM[idioma];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function tempoNoAr() {
  const s = Math.floor((Date.now() - inicioVisita) / 1000);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}
// Espera que só conta com o terminal na tela (fora dela, a sequência fica parada onde estava).
function esperar(ms, minha) {
  return new Promise((ok) => {
    let falta = ms;
    const id = setInterval(() => {
      if (minha !== rodada) {
        clearInterval(id);
        return;
      }
      if (terminalNaTela) falta -= 50;
      if (falta <= 0) {
        clearInterval(id);
        ok();
      }
    }, 50);
  });
}
// Repete `quadro(i)` a cada `ms` até ele devolver false (pausa fora da tela).
function animar(ms, minha, quadro) {
  return new Promise((ok) => {
    let i = 0;
    const id = setInterval(() => {
      if (minha !== rodada) {
        clearInterval(id);
        return;
      }
      if (!terminalNaTela) return;
      if (quadro(i++) === false) {
        clearInterval(id);
        ok();
      }
    }, ms);
  });
}
// Barra de status (tmux): acende a aba da cena atual.
function marcarCena(cena) {
  document.querySelectorAll('.t-abas [data-cena]').forEach((el) => el.classList.toggle('ativa', el.dataset.cena === cena));
}
function rolarFim() {
  caixaTerminal.scrollTop = caixaTerminal.scrollHeight;
}

// Digita o comando no prompt e devolve a caixa onde vai a resposta.
async function comando(texto, minha) {
  terminal.innerHTML = '';
  const linha = document.createElement('span');
  linha.className = 't-linha';
  terminal.append(linha);
  for (let i = 0; i <= texto.length; i++) {
    linha.innerHTML = `<span class="t-prompt">$</span> ${esc(texto.slice(0, i))}<span class="t-cursor"></span>`;
    await esperar(i === 0 ? 500 : 55 + Math.random() * 45, minha);
    if (minha !== rodada) return null;
  }
  linha.innerHTML = `<span class="t-prompt">$</span> ${esc(texto)}`;
  const saida = document.createElement('div');
  saida.className = 't-saida-bloco';
  terminal.append(saida);
  await esperar(250, minha);
  return minha === rodada ? saida : null;
}

// ---------- Cenas ----------
function neofetch(saida, estatico = false) {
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
  saida.innerHTML = `<span class="nf"><span class="nf-arte">${arte.join('')}</span><span class="nf-info">${info.join('')}</span></span>`;
  if (estatico) {
    saida.querySelectorAll('.nf-l').forEach((l) => l.classList.add('on'));
    return;
  }
  [saida.querySelectorAll('.nf-arte .nf-l'), saida.querySelectorAll('.nf-info .nf-l')].forEach((grupo) =>
    grupo.forEach((l, i) =>
      setTimeout(() => {
        l.classList.add('on');
        rolarFim(); // se não couber (telas baixas), rola como um terminal de verdade
      }, 40 + i * 55),
    ),
  );
}

// Impressão 3D: o logo KR sobe camada por camada (de baixo para cima, como na impressora), com o bico passando.
async function impressao(saida, minha) {
  const t = tx().impressao;
  const altura = ARTE.length;
  const largura = ARTE[0].length;
  const passo = 4;
  const porCamada = Math.ceil(largura / passo);
  const total = altura * porCamada;
  saida.innerHTML = `<span class="t-titulo t-3d">${esc(t.titulo)}</span><span class="t-impressao"></span><span class="t-progresso"></span><span class="t-final"></span>`;
  const mesa = saida.querySelector('.t-impressao');
  const barra = saida.querySelector('.t-progresso');
  const desenhar = (q) => {
    const camada = Math.min(altura, Math.floor(q / porCamada));
    const coluna = (q % porCamada) * passo;
    const imprimindo = q < total;
    const linhas = ARTE.map((linha, r) => {
      const deBaixo = altura - 1 - r;
      if (deBaixo < camada) return esc(linha);
      if (deBaixo === camada && imprimindo) return esc(linha.slice(0, coluna + passo).padEnd(largura, ' '));
      return ' '.repeat(largura);
    });
    // O bico fica na linha logo acima da camada em impressão (uma linha extra no alto para a última camada).
    const bico = imprimindo ? `<span class="t-bico">${' '.repeat(Math.min(largura - 1, coluna + passo - 1))}▼</span>` : ' ';
    const linhaBico = altura - 1 - camada - 1;
    if (imprimindo && linhaBico >= 0) {
      linhas[linhaBico] = bico;
      linhas.unshift(' ');
    } else linhas.unshift(bico);
    mesa.innerHTML = `${linhas.join('\n')}\n${'▔'.repeat(largura + 2)}`;
    const pct = Math.round((Math.min(q, total) / total) * 100);
    const cheio = Math.round(pct / 5);
    barra.textContent = `${t.camada} ${Math.min(altura, camada + (imprimindo ? 1 : 0))}/${altura}  ${'▓'.repeat(cheio)}${'░'.repeat(20 - cheio)} ${pct}%`;
  };
  await animar(80, minha, (q) => {
    desenhar(q);
    return q < total;
  });
  if (minha !== rodada) return;
  saida.querySelector('.t-final').innerHTML = `<span class="t-ok">${esc(t.pronto)}</span>\n<span class="t-texto">${esc(t.texto)}</span>`;
  rolarFim();
}

// Rota do Bifrost: um pacote de cada protocolo anda pelo fio até o gateway e o Raspberry Pi.
async function rota(saida, minha) {
  const t = tx().rota;
  const grade = ['ESP-NOW ─┐', 'LoRa ────┼▶[gateway]▶[Raspberry Pi]▶✓', 'MQTT ────┘'];
  const juncao = grade[1].indexOf('┼');
  const cores = ['p-indigo', 'p-ciano', 'p-ambar'];
  const caminhos = grade.map((linha, r) => {
    const pontos = [];
    for (let c = linha.search(/[─┼]/); c <= juncao; c++) pontos.push([r, c]);
    if (r !== 1) pontos.push([1, juncao]);
    for (let c = juncao + 1; c < grade[1].length - 1; c++) pontos.push([1, c]);
    return pontos;
  });
  const passos = caminhos.flatMap((cam, p) => cam.map((pt) => [p, ...pt]));
  saida.innerHTML = `<span class="t-titulo">${esc(t.titulo)}</span><span class="t-rota"></span><span class="t-final"></span>`;
  const quadro = saida.querySelector('.t-rota');
  const marcar = (r, c) => {
    const linhas = grade.map((l) => [...l].map(esc));
    if (r !== null) linhas[r][c] = '<span class="t-pacote">●</span>';
    return linhas.map((l) => l.join('')).join('\n');
  };
  await animar(45, minha, (i) => {
    if (i >= passos.length) return false;
    const [p, r, c] = passos[i];
    quadro.innerHTML = marcar(r, c);
    quadro.className = `t-rota ${cores[p]}`;
    return true;
  });
  if (minha !== rodada) return;
  quadro.innerHTML = marcar(null);
  saida.querySelector('.t-final').innerHTML = `<span class="t-texto">${esc(t.texto)}</span>`;
}

// Rosto da Atlas: dois olhos arredondados que piscam e olham para o mouse (sem mouse, olham em volta).
async function atlas(saida, minha) {
  const t = tx().atlas;
  const L = 24;
  const A = 6;
  saida.innerHTML = `<span class="t-titulo">${esc(t.titulo)}</span><span class="t-atlas"></span><span class="t-fala">${esc(t.fala)}</span>`;
  const rosto = saida.querySelector('.t-atlas');
  let dx = 0;
  let dy = 0;
  let piscando = false;
  const desenhar = () => {
    const linhas = Array.from({ length: A }, () => Array(L).fill(' '));
    [5, 15].forEach((x0) => {
      for (let y = 0; y < 4; y++) {
        if (piscando && y !== 2) continue;
        for (let x = 0; x < 4; x++) {
          const yy = 1 + dy + y;
          const xx = x0 + dx + x;
          if (yy >= 0 && yy < A && xx >= 0 && xx < L) linhas[yy][xx] = piscando ? '▄' : '█';
        }
      }
    });
    rosto.textContent = `╭${'─'.repeat(L)}╮\n${linhas.map((l) => `│${l.join('')}│`).join('\n')}\n╰${'─'.repeat(L)}╯`;
  };
  desenhar();
  const olhar = (e) => {
    const r = rosto.getBoundingClientRect();
    const nx = Math.max(-3, Math.min(3, Math.round(((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)) * 4)));
    const ny = Math.max(-1, Math.min(1, Math.round(((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)) * 2)));
    if (nx !== dx || ny !== dy) {
      dx = nx;
      dy = ny;
      desenhar();
    }
  };
  if (temMouse) addEventListener('pointermove', olhar, { passive: true });
  pararCena = () => removeEventListener('pointermove', olhar);
  // ~7 s de rosto: pisca de vez em quando; sem mouse, olha em volta.
  await animar(140, minha, (i) => {
    if (i >= 50) return false;
    piscando = i % 22 === 21;
    if (!temMouse && i % 9 === 0) {
      dx = Math.round(Math.random() * 6 - 3);
      dy = Math.round(Math.random() * 2 - 1);
    }
    desenhar();
    return true;
  });
  pararCena?.();
  pararCena = null;
}

// ---------- Sequência ----------
async function sequencia(minha) {
  const cenas = [
    ['neofetch', 'neofetch', async (s) => {
      neofetch(s);
      await esperar(7000, minha);
    }],
    ['impressao', 'print kr.gcode', async (s) => {
      await impressao(s, minha);
      await esperar(4500, minha);
    }],
    ['rota', 'bifrost route', async (s) => {
      await rota(s, minha);
      await esperar(4500, minha);
    }],
    ['atlas', 'ssh atlas', (s) => atlas(s, minha)],
  ];
  while (minha === rodada) {
    for (const [cena, cmd, rodar] of cenas) {
      marcarCena(cena);
      const saida = await comando(cmd, minha);
      if (!saida) return;
      await rodar(saida);
      if (minha !== rodada) return;
    }
  }
}

// O relógio do neofetch atualiza só com o terminal na tela.
setInterval(() => {
  if (!terminalNaTela) return;
  terminal.querySelectorAll('.nf-tempo').forEach((el) => (el.textContent = tempoNoAr()));
}, 1000);

// Chamado pelo main.js ao trocar de idioma (e aqui, na primeira vez que o terminal aparece).
function reiniciarTerminal() {
  rodada += 1;
  pararCena?.();
  pararCena = null;
  terminal.innerHTML = '';
  if (poucoMovimento) {
    marcarCena('neofetch');
    terminal.innerHTML = '<span class="t-linha"><span class="t-prompt">$</span> neofetch</span><div class="t-saida-bloco"></div>';
    neofetch(terminal.lastElementChild, true);
    return;
  }
  if (terminalVisto) sequencia(rodada);
}

new IntersectionObserver(
  (entradas) => {
    terminalNaTela = entradas[0].isIntersecting;
    if (terminalNaTela && !terminalVisto) {
      terminalVisto = true;
      reiniciarTerminal();
    }
  },
  { threshold: 0 }, // começa a digitar já com a ponta da janela aparecendo no topo
).observe(caixaTerminal);
if (poucoMovimento) reiniciarTerminal();
