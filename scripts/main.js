// Comportamentos do portfólio (o movimento ligado à rolagem fica em scripts/movimento.js).
//   1. Idioma (PT/EN) — inglês lido do próprio HTML, português de scripts/textos.js
//   2. Efeito de digitação no título ("Hey, I'm ...") e terminal do topo
//   Rede animada do fundo do topo (canvas)
//   Formulário de contato, seção ativa no menu e ano do rodapé

document.documentElement.classList.add('js'); // o CSS só esconde o que anima quando há JS

const poucoMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 1. Idioma ----------
// Escolha salva no navegador; na primeira visita, segue o idioma do sistema.
function idiomaInicial() {
  try {
    const salvo = localStorage.getItem('idioma');
    if (salvo === 'pt' || salvo === 'en') return salvo;
  } catch {
    // modo privado ou armazenamento bloqueado: segue sem salvar
  }
  return navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

// O inglês vem do HTML (fonte única): lido uma vez, antes de qualquer troca de idioma.
TEXTOS.en = { titulo: document.title, descricao: document.querySelector('meta[name="description"]').content };
document.querySelectorAll('[data-i18n]').forEach((el) => (TEXTOS.en[el.dataset.i18n] = el.textContent.trim()));
document.querySelectorAll('[data-i18n-html]').forEach((el) => (TEXTOS.en[el.dataset.i18nHtml] = el.innerHTML.trim()));
document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
  const [atributo, chave] = el.dataset.i18nAttr.split(':');
  TEXTOS.en[chave] = el.getAttribute(atributo);
});

let idioma = idiomaInicial();

function aplicarIdioma(novo) {
  idioma = novo;
  const t = TEXTOS[novo];
  document.documentElement.lang = novo === 'pt' ? 'pt-BR' : 'en';
  document.title = t.titulo;
  document.querySelector('meta[name="description"]').content = t.descricao;

  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t[el.dataset.i18n]));
  // Só textos do próprio site (HTML e textos.js, confiáveis) entram como HTML.
  document.querySelectorAll('[data-i18n-html]').forEach((el) => (el.innerHTML = t[el.dataset.i18nHtml]));
  // data-i18n-attr="atributo:chave"
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const [atributo, chave] = el.dataset.i18nAttr.split(':');
    el.setAttribute(atributo, t[chave]);
  });

  // O botão mostra o idioma para o qual ele troca.
  document.getElementById('trocar-idioma').textContent = novo === 'pt' ? 'EN' : 'PT';
  reiniciarDigitacao();
  if (typeof reiniciarTerminal === 'function' && terminal) reiniciarTerminal();
  // Avisa o movimento.js: textos trocados precisam ser divididos em palavras de novo.
  document.dispatchEvent(new CustomEvent('idioma-trocado'));
}

document.getElementById('trocar-idioma').addEventListener('click', () => {
  const novo = idioma === 'pt' ? 'en' : 'pt';
  try {
    localStorage.setItem('idioma', novo);
  } catch {
    // sem armazenamento: a troca vale só até fechar a página
  }
  aplicarIdioma(novo);
});

// ---------- 2. Digitação ----------
// Escreve uma palavra, espera, apaga e passa para a próxima, em loop.
const alvo = document.getElementById('digitando');
let temporizador = null;

function reiniciarDigitacao() {
  clearTimeout(temporizador);
  const palavras = PALAVRAS[idioma];
  alvo.textContent = palavras[0];
  if (poucoMovimento) return; // quem pede menos movimento vê só o nome

  let palavra = 0;
  let letras = palavras[0].length; // começa com a primeira palavra já escrita
  let apagando = true;

  function passo() {
    const atual = palavras[palavra];
    letras += apagando ? -1 : 1;
    alvo.textContent = atual.slice(0, letras);

    let espera = apagando ? 40 : 100;
    if (!apagando && letras === atual.length) {
      apagando = true;
      espera = 2000; // pausa com a palavra inteira na tela
    } else if (apagando && letras === 0) {
      apagando = false;
      palavra = (palavra + 1) % palavras.length;
    }
    temporizador = setTimeout(passo, espera);
  }
  temporizador = setTimeout(passo, 2000);
}

// ---------- Terminal do topo ----------
// Digita as linhas de TERMINAL (scripts/textos.js) uma vez; comandos letra a letra, respostas de uma vez.
const terminal = document.getElementById('terminal');
let temporizadorTerminal = null;

function reiniciarTerminal() {
  clearTimeout(temporizadorTerminal);
  const linhas = TERMINAL[idioma];
  terminal.textContent = '';
  const html = (l) => (l.startsWith('$ ') ? `<span class="t-prompt">$</span> ${l.slice(2)}` : `<span class="t-saida">${l}</span>`);
  if (poucoMovimento) {
    terminal.innerHTML = linhas.map(html).join('\n');
    return;
  }
  let linha = 0;
  let letra = 0;
  const feitas = [];
  function passo() {
    const atual = linhas[linha];
    if (atual.startsWith('$ ') && letra < atual.length) {
      letra += 1;
      terminal.innerHTML = [...feitas, html(atual.slice(0, letra))].join('\n');
      temporizadorTerminal = setTimeout(passo, 38 + Math.random() * 50);
      return;
    }
    feitas.push(html(atual));
    terminal.innerHTML = feitas.join('\n');
    linha += 1;
    letra = 0;
    if (linha < linhas.length) temporizadorTerminal = setTimeout(passo, atual.startsWith('$ ') ? 260 : 520);
  }
  temporizadorTerminal = setTimeout(passo, 900);
}

aplicarIdioma(idioma); // também inicia a digitação

// ---------- Rede do fundo do topo ----------
// Nós que andam devagar, ligados quando estão perto, e "pacotes" que correm pelas ligações (como sensores trocando mensagens).
// Para quando o topo sai da tela; com pouco movimento, desenha um quadro parado.
(() => {
  const tela = document.querySelector('.rede');
  const ctx = tela.getContext('2d');
  let largura = 0, altura = 0, nos = [], pacotes = [], rodando = false, quadro = 0;
  const DIST = 150;

  function montar() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    largura = tela.clientWidth;
    altura = tela.clientHeight;
    tela.width = largura * dpr;
    tela.height = altura * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const qtd = Math.round(Math.min(70, (largura * altura) / 16000));
    nos = Array.from({ length: qtd }, () => ({
      x: Math.random() * largura,
      y: Math.random() * altura,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: 1.6 + Math.random() * 1.6,
    }));
    pacotes = [];
  }

  function desenhar() {
    ctx.clearRect(0, 0, largura, altura);
    for (const n of nos) {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > largura) n.vx *= -1;
      if (n.y < 0 || n.y > altura) n.vy *= -1;
    }
    for (let i = 0; i < nos.length; i++) {
      for (let k = i + 1; k < nos.length; k++) {
        const a = nos[i], b = nos[k];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > DIST) continue;
        ctx.strokeStyle = `rgba(37, 99, 235, ${0.16 * (1 - d / DIST)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (rodando && pacotes.length < 14 && Math.random() < 0.0009) pacotes.push({ a, b, t: 0 });
      }
    }
    ctx.fillStyle = 'rgba(37, 99, 235, 0.45)';
    for (const n of nos) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    pacotes = pacotes.filter((p) => (p.t += 0.012) < 1);
    for (const p of pacotes) {
      const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
      ctx.fillStyle = 'rgba(8, 145, 178, 0.9)';
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (rodando) quadro = requestAnimationFrame(desenhar);
  }

  new ResizeObserver(() => {
    montar();
    if (!rodando) desenhar();
  }).observe(tela);
  if (poucoMovimento) return;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !rodando) {
      rodando = true;
      quadro = requestAnimationFrame(desenhar);
    } else if (!e.isIntersecting && rodando) {
      rodando = false;
      cancelAnimationFrame(quadro);
    }
  }).observe(tela);
})();

// ---------- 5. Formulário de contato ----------
// Validação ao sair do campo, erro específico ao lado, nada apagado, botão que vira spinner e check.
// Sem JavaScript o envio normal (action + POST) continua valendo.
const form = document.getElementById('form-contato');
const botaoEnviar = form.querySelector('.enviar');
const painelOk = document.getElementById('resultado-ok');
const painelErro = document.getElementById('resultado-erro');
let falhasSeguidas = 0;

const REGRAS = {
  name: (v) => v.trim().length >= 2,
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
  message: (v) => v.trim().length >= 10,
};
const campos = [...form.querySelectorAll('input[name], textarea[name]')].filter((c) => REGRAS[c.name]);

function validar(campo) {
  const ok = REGRAS[campo.name](campo.value);
  campo.setAttribute('aria-invalid', ok ? 'false' : 'true');
  document.getElementById(campo.getAttribute('aria-describedby')).hidden = ok;
  return ok;
}
campos.forEach((campo) => {
  campo.addEventListener('blur', () => validar(campo));
  // depois de um erro, some assim que a pessoa corrige (sem esperar sair do campo)
  campo.addEventListener('input', () => campo.getAttribute('aria-invalid') === 'true' && validar(campo));
});

function estadoBotao(estado) {
  botaoEnviar.dataset.estado = estado;
  botaoEnviar.disabled = estado === 'enviando' || estado === 'ok'; // sem clique duplo
}

form.noValidate = true; // as mensagens são nossas; sem JS vale a validação do navegador

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (botaoEnviar.disabled) return; // já enviando (ou enviado): ignora Enter e cliques repetidos
  painelErro.hidden = true;
  document.getElementById('erro-simples').hidden = true;
  document.getElementById('enviar-simples').hidden = true;
  if (form.elements._honey.value) return; // robô: finge que enviou e descarta
  const invalidos = campos.filter((c) => !validar(c));
  if (invalidos.length) return invalidos[0].focus();

  estadoBotao('enviando');
  try {
    // endpoint AJAX do FormSubmit (mesmo serviço e mesmo destino do action)
    const resposta = await fetch(form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new FormData(form),
    });
    const dados = await resposta.json();
    if (!resposta.ok || String(dados.success) !== 'true') throw new Error('envio recusado');
    falhasSeguidas = 0;
    estadoBotao('ok');
    form.reset();
    campos.forEach((c) => c.setAttribute('aria-invalid', 'false'));
    painelOk.hidden = false;
    painelOk.focus();
  } catch {
    falhasSeguidas += 1;
    estadoBotao('repetir');
    painelErro.hidden = false;
    // Segunda falha seguida: oferece o envio normal do formulário (como era antes), com aviso e por escolha da pessoa.
    if (falhasSeguidas >= 2) {
      document.getElementById('erro-simples').hidden = false;
      document.getElementById('enviar-simples').hidden = false;
    }
  }
});

// Envio normal (sem AJAX): abre a página do FormSubmit. Só acontece se a pessoa clicar.
document.getElementById('enviar-simples').addEventListener('click', () => {
  HTMLFormElement.prototype.submit.call(form);
});

document.getElementById('enviar-outra').addEventListener('click', () => {
  painelOk.hidden = true;
  estadoBotao('pronto');
  form.elements.name.focus();
});

// ---------- Seção ativa no menu ----------
// O link da seção que está na tela ganha aria-current="location" (o CSS desenha o sublinhado).
const linksMenu = [...document.querySelectorAll('.barra nav a[href^="#"]')];
const secoes = linksMenu.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
const observadorSecao = new IntersectionObserver(
  (entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      for (const a of linksMenu) {
        if (a.getAttribute('href') === `#${e.target.id}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    }
  },
  // Faixa fina no meio da tela: a seção que cruza o meio é a atual.
  { rootMargin: '-45% 0px -50% 0px' },
);
secoes.forEach((sec) => observadorSecao.observe(sec));

// ---------- 5. Ano do rodapé ----------
document.getElementById('ano').textContent = String(new Date().getFullYear());
