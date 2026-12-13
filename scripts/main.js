// Comportamentos do portfólio (o movimento ligado à rolagem fica em scripts/movimento.js).
//   1. Idioma (PT/EN) — inglês lido do próprio HTML, português de scripts/textos.js
//   2. Efeito de digitação no título ("Hey, I'm ..."); o terminal do topo fica em scripts/terminal.js
//   Menu do celular (botão que abre o painel)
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

// ---------- Sobre: tempo de casa e painel das habilidades ----------
// Tempo de empresa calculado a partir da data de entrada (data-desde), para nunca ficar desatualizado.
function tempoDeCasa(desde) {
  const [a, m, d] = desde.split('-').map(Number);
  const hoje = new Date();
  let meses = (hoje.getFullYear() - a) * 12 + (hoje.getMonth() + 1 - m);
  if (hoje.getDate() < d) meses -= 1;
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const pt = idioma === 'pt';
  const parte = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const txtAnos = parte(anos, pt ? 'ano' : 'year', pt ? 'anos' : 'years');
  const txtMeses = parte(resto, pt ? 'mês' : 'month', pt ? 'meses' : 'months');
  if (!resto) return txtAnos;
  if (!anos) return txtMeses;
  return `${txtAnos} ${pt ? 'e' : 'and'} ${txtMeses}`;
}
// Cada cartão de habilidade tem um painel: mostra a descrição da habilidade em foco (mouse, Tab ou toque).
// Fica dentro do cartão: não cobre título nem outras etiquetas, e funciona no celular.
function escolherHabilidade(botao) {
  const cartao = botao.closest('.habilidade');
  cartao.querySelectorAll('.skill').forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
  const painel = cartao.querySelector('.skill-dica');
  painel.textContent = botao.dataset.dica;
}
function atualizarSobre() {
  const casa = document.getElementById('tempo-casa');
  if (casa) casa.textContent = tempoDeCasa(casa.dataset.desde);
  document.querySelectorAll('.habilidade').forEach((cartao) => {
    const ativo = cartao.querySelector('.skill[aria-pressed="true"]') || cartao.querySelector('.skill');
    if (ativo) escolherHabilidade(ativo);
  });
}
document.querySelectorAll('.skill').forEach((botao) => {
  botao.addEventListener('click', () => escolherHabilidade(botao));
  botao.addEventListener('focus', () => escolherHabilidade(botao));
  botao.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') escolherHabilidade(botao);
  });
});
atualizarSobre();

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
  if (typeof reiniciarTerminal === 'function') reiniciarTerminal(); // scripts/terminal.js
  atualizarSobre();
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

aplicarIdioma(idioma); // também inicia a digitação

// ---------- Menu do celular ----------
// O botão abre/fecha o painel do menu. Fecha ao escolher um link, com Esc (o foco volta ao botão) ou tocando fora.
const barraTopo = document.querySelector('.barra');
const menuBotao = document.querySelector('.menu-botao');
function abrirMenu(abrir, devolverFoco = false) {
  barraTopo.classList.toggle('menu-aberto', abrir);
  menuBotao.setAttribute('aria-expanded', String(abrir));
  if (!abrir && devolverFoco) menuBotao.focus();
}
menuBotao.addEventListener('click', () => abrirMenu(!barraTopo.classList.contains('menu-aberto')));
document.querySelectorAll('.barra nav a').forEach((a) => a.addEventListener('click', () => abrirMenu(false)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && barraTopo.classList.contains('menu-aberto')) abrirMenu(false, true);
});
document.addEventListener('click', (e) => {
  if (barraTopo.classList.contains('menu-aberto') && !barraTopo.contains(e.target)) abrirMenu(false);
});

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

// ---------- Vidro líquido (refração) ----------
// Só no Chrome/Edge (únicos que aplicam filtro SVG no backdrop-filter; navigator.userAgentData só existe neles).
// Para cada vidro, um mapa de deslocamento do tamanho do elemento: o fundo é puxado para dentro perto das bordas,
// como uma lente. Os outros navegadores ficam com o desfoque do CSS.
(() => {
  if (!navigator.userAgentData || poucoMovimento) return;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; // sem display:none: o Chrome deixa de achar o filtro
  document.body.append(svg);

  function mapa(w, h, borda) {
    const tela = document.createElement('canvas');
    tela.width = w;
    tela.height = h;
    const ctx = tela.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const forca = (dist) => (dist < borda ? (1 - dist / borda) ** 2 : 0);
    for (let y = 0; y < h; y++) {
      const fy = forca(y) - forca(h - 1 - y);
      for (let x = 0; x < w; x++) {
        const fx = forca(x) - forca(w - 1 - x);
        const i = (y * w + x) * 4;
        d[i] = 128 + 127 * fx; // vermelho: deslocamento horizontal
        d[i + 1] = 128 + 127 * fy; // verde: vertical
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return tela.toDataURL();
  }

  const alvos = [
    ['.barra .linha', 22],
    ['.conheca', 26],
  ];
  alvos.forEach(([seletor, escala], n) => {
    const el = document.querySelector(seletor);
    if (!el) return;
    const id = `vidro-${n}`;
    const filtro = document.createElementNS(NS, 'filter');
    filtro.id = id;
    filtro.setAttribute('filterUnits', 'userSpaceOnUse');
    filtro.setAttribute('primitiveUnits', 'userSpaceOnUse');
    filtro.setAttribute('color-interpolation-filters', 'sRGB');
    filtro.setAttribute('x', '0');
    filtro.setAttribute('y', '0');
    filtro.innerHTML = `<feImage x="0" y="0" preserveAspectRatio="none" result="mapa"/>
      <feDisplacementMap in="SourceGraphic" in2="mapa" scale="${escala}" xChannelSelector="R" yChannelSelector="G"/>`;
    svg.append(filtro);
    const imagem = filtro.querySelector('feImage');
    let pedido = 0;
    const montar = () => {
      pedido = 0;
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      filtro.setAttribute('width', w);
      filtro.setAttribute('height', h);
      imagem.setAttribute('width', w);
      imagem.setAttribute('height', h);
      imagem.setAttribute('href', mapa(w, h, Math.min(18, h / 3)));
      el.style.setProperty('--refracao', `url(#${id})`);
    };
    montar();
    new ResizeObserver(() => {
      if (!pedido) pedido = requestAnimationFrame(montar);
    }).observe(el);
  });
  document.documentElement.classList.add('vidro-refrata');
})();

// ---------- 5. Ano do rodapé ----------
document.getElementById('ano').textContent = String(new Date().getFullYear());
