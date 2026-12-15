// Movimento ligado à rolagem: GSAP + ScrollTrigger (animações) e Lenis (rolagem suave).
// Regras:
//   - Tudo fica dentro de gsap.matchMedia: com "menos movimento" no sistema, nada daqui roda (sem Lenis, sem pinos).
//   - Só gsap.from/fromTo: o CSS nunca esconde conteúdo. Se este arquivo ou as bibliotecas falharem, o site aparece inteiro.
//   - Pinos e trilho horizontal só no desktop (>= 1001px). No celular as seções são uma pilha normal.
//
//   1. Rolagem suave (Lenis) e links internos
//   2. Barra do topo (fundo ao rolar, some ao descer e volta ao subir)
//   3. Topo: entrada do título e saída ao rolar
//   4. Palco: a janela sobe e se endireita (como as dos projetos)
//   5. Frase grande que acende palavra por palavra
//   6. Títulos, mosaico e faixa de tecnologias
//   7. Projetos em trilho horizontal
//   8. Contato e rodapé
//   9. Cursor e botões "ímã" (só com mouse)

(() => {
  const barra = document.querySelector('.barra');

  // A barra ganha fundo assim que a página sai do topo (vale também sem as bibliotecas e com pouco movimento).
  const marcarRolagem = () => barra.classList.toggle('rolou', scrollY > 8);
  addEventListener('scroll', marcarRolagem, { passive: true });
  marcarRolagem();

  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  let lenis = null;

  // Divide o texto de um elemento em <span class="palavra"> sem perder <strong> e afins.
  function dividirPalavras(el) {
    const andar = (no) => {
      for (const filho of [...no.childNodes]) {
        if (filho.nodeType === Node.TEXT_NODE) {
          const partes = filho.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          for (const p of partes) {
            if (!p) continue;
            if (/^\s+$/.test(p)) frag.append(p);
            else {
              const s = document.createElement('span');
              s.className = 'palavra';
              s.textContent = p;
              frag.append(s);
            }
          }
          filho.replaceWith(frag);
        } else if (filho.nodeType === Node.ELEMENT_NODE) andar(filho);
      }
    };
    andar(el);
    return $$('.palavra', el);
  }

  // Rolar até um ponto da página: usa o Lenis quando ele existe.
  function rolarAte(alvo, imediato = false) {
    if (lenis) lenis.scrollTo(alvo, { immediate: imediato }); // o Lenis já desconta o scroll-padding-top (barra fixa)
    else if (typeof alvo === 'number') scrollTo({ top: alvo, behavior: 'auto' });
    else alvo.scrollIntoView();
  }

  const mm = gsap.matchMedia();

  mm.add(
    {
      movimento: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 1001px)',
      mouse: '(hover: hover) and (pointer: fine)',
    },
    (contexto) => {
      const { movimento, desktop, mouse } = contexto.conditions;
      if (!movimento) return;
      const limpar = [];

      // ---------- 1. Rolagem suave ----------
      if (window.Lenis) {
        lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
        lenis.on('scroll', ScrollTrigger.update);
        const tique = (t) => lenis.raf(t * 1000);
        gsap.ticker.add(tique);
        gsap.ticker.lagSmoothing(0);
        limpar.push(() => {
          gsap.ticker.remove(tique);
          lenis.destroy();
          lenis = null;
        });
      }

      // Links internos (#secao): rolagem suave até a seção e foco nela (teclado e leitor de tela seguem junto).
      const aoClicarLink = (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        const alvo = document.querySelector(a.getAttribute('href'));
        if (!alvo) return;
        e.preventDefault();
        rolarAte(alvo);
        history.pushState(null, '', a.getAttribute('href'));
        if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
        alvo.focus({ preventScroll: true });
      };
      document.addEventListener('click', aoClicarLink);
      limpar.push(() => document.removeEventListener('click', aoClicarLink));

      // ---------- 2. Barra do topo ----------
      // Some ao descer (mais tela para o conteúdo) e volta ao subir; nunca some com foco dentro dela.
      // Só volta depois de uma subida de verdade (60px): o encaixe dos projetos recua alguns pixels e não deve fazê-la piscar.
      let ultimoY = scrollY;
      let subida = 0;
      let encaixando = false; // o encaixe dos projetos (seção 7) está movendo a página: a barra não volta por isso
      const aoRolar = () => {
        const y = scrollY;
        const d = y - ultimoY;
        ultimoY = y;
        subida = d < 0 && !encaixando ? subida - d : 0;
        if (y < 240) barra.classList.remove('escondida');
        else if (d > 2 && !barra.contains(document.activeElement) && !barra.classList.contains('menu-aberto')) barra.classList.add('escondida');
        else if (subida > 60 && !encaixando) barra.classList.remove('escondida');
      };
      addEventListener('scroll', aoRolar, { passive: true });
      limpar.push(() => {
        removeEventListener('scroll', aoRolar);
        barra.classList.remove('escondida');
      });

      // ---------- 3. Topo ----------
      const entrada = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.4 } });
      entrada
        .from('.linha-h1', { yPercent: 115, rotate: 3, stagger: 0.12 }, 0.15)
        .from('.home-base > *', { y: 40, opacity: 0, stagger: 0.08 }, 0.55);

      gsap.to('.home-conteudo', {
        yPercent: -18,
        scale: 0.96,
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: { trigger: '.home', start: 'top top', end: 'bottom top', scrub: true },
      });

      // ---------- 4. Palco ----------
      // A janela já aparece no topo, deitada para trás (como a tela de um notebook abrindo), com o terminal digitando:
      // dá vontade de rolar. Rolando, ela levanta e assenta reta, presa à rolagem (vai e volta). A posição deitada é
      // a da página no topo (start: 0). Na carga, a cena sobe até essa posição (na .cena, para não brigar com a rolagem).
      // Sem recorte (clip-path): ele cortava a sombra e deixava um contorno duro.
      gsap.from('.palco .cena', { y: 160, opacity: 0, duration: 1.6, delay: 0.45, ease: 'expo.out' });
      // Quanto subir o iPad deitado para a borda de cima ficar onde ele reto começaria (fim do topo):
      // assim, em qualquer tela, aparece só a ponta (o CSS deixa ~130px dela na primeira tela).
      const janelaPalco = $('.palco .ipad');
      const deitada = desktop ? { a: 26, s: 0.86, P: 1600 } : { a: 26, s: 0.9, P: 1000 };
      // Mede de verdade: aplica a pose deitada por um instante e compara a borda de cima com a da janela reta.
      // A subida acontece "lá no fundo" (a borda está afastada pela inclinação), então anda menos na tela:
      // mede quanto anda e corrige na proporção (é linear).
      const subirDeitada = () => {
        const el = janelaPalco;
        const antes = el.style.transform;
        const topo = (y) => {
          el.style.transform = `perspective(${deitada.P}px) translate(0px, ${y}px) rotateX(${deitada.a}deg) scale(${deitada.s})`;
          return el.getBoundingClientRect().top;
        };
        el.style.transformOrigin = '50% 100%';
        el.style.transform = 'none';
        const reta = el.getBoundingClientRect().top;
        const t0 = topo(0);
        const queda = t0 - reta;
        const anda = (topo(-queda) - t0) / -queda; // quanto a borda anda na tela por pixel de subida
        el.style.transform = antes;
        return anda > 0.05 ? -queda / anda : -queda;
      };
      gsap.fromTo(
        janelaPalco,
        { y: subirDeitada, rotateX: deitada.a, scale: deitada.s, transformPerspective: deitada.P, transformOrigin: '50% 100%' },
        {
          y: 0,
          rotateX: 0,
          scale: 1,
          ease: 'power2.out',
          immediateRender: true,
          scrollTrigger: desktop
            ? { trigger: '.palco', start: 0, end: 'top 10%', scrub: 0.6, invalidateOnRefresh: true }
            : { trigger: '.palco .janela', start: 0, end: 'top 30%', scrub: 0.5, invalidateOnRefresh: true },
        },
      );
      // Com mouse, o iPad inclina de leve para o lado do ponteiro (como os cartões do Acervo, mais fraco).
      // Na .ipad-moldura (por CSS), separado do .ipad, que é o que anda com a rolagem.
      if (mouse) {
        const moldura = $('.palco .ipad-moldura');
        const aoMover = (e) => {
          const r = moldura.getBoundingClientRect();
          moldura.classList.add('inclinando');
          moldura.style.setProperty('--rx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          moldura.style.setProperty('--ry', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
        };
        const aoSair = () => {
          moldura.classList.remove('inclinando');
          moldura.style.removeProperty('--rx');
          moldura.style.removeProperty('--ry');
        };
        moldura.addEventListener('pointermove', aoMover, { passive: true });
        moldura.addEventListener('pointerleave', aoSair);
        limpar.push(() => {
          moldura.removeEventListener('pointermove', aoMover);
          moldura.removeEventListener('pointerleave', aoSair);
          aoSair();
        });
      }
      // O brilho de trás é forte com a janela deitada e some quando ela assenta.
      gsap.fromTo('.cena-brilho', { opacity: 1 }, {
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: { trigger: '.palco', start: 0, end: 'top 10%', scrub: true },
      });

      // ---------- 5. Frase grande ----------
      const manifesto = $('.manifesto');
      let tweenManifesto = null;
      const montarManifesto = () => {
        tweenManifesto?.scrollTrigger?.kill();
        tweenManifesto?.kill();
        const palavras = dividirPalavras(manifesto);
        tweenManifesto = gsap.fromTo(
          palavras,
          { opacity: 0.16 },
          {
            opacity: 1,
            stagger: 0.12,
            ease: 'none',
            scrollTrigger: { trigger: manifesto, start: 'top 82%', end: 'bottom 45%', scrub: true },
          },
        );
      };
      montarManifesto();
      // Trocar o idioma reescreve o texto (e apaga a divisão): divide de novo e recalcula as posições.
      const aoTrocarIdioma = () => {
        montarManifesto();
        ScrollTrigger.refresh();
      };
      document.addEventListener('idioma-trocado', aoTrocarIdioma);
      limpar.push(() => {
        document.removeEventListener('idioma-trocado', aoTrocarIdioma);
        tweenManifesto?.kill();
      });

      // ---------- 6. Títulos, mosaico e faixa ----------
      $$('.olho').forEach((h) => {
        gsap.from(h.children, {
          yPercent: 100,
          opacity: 0,
          stagger: 0.08,
          duration: 1.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: h, start: 'top 88%' },
        });
      });
      $$('.titulo-secao p').forEach((p) => {
        gsap.from(p, { y: 30, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 90%' } });
      });

      const blocos = $$('.bento > *');
      gsap.set(blocos, { y: 90, opacity: 0, rotateX: -8, transformOrigin: '50% 0%' });
      ScrollTrigger.batch(blocos, {
        start: 'top 92%',
        onEnter: (lote) => gsap.to(lote, { y: 0, opacity: 1, rotateX: 0, stagger: 0.09, duration: 1.2, ease: 'expo.out', overwrite: true }),
        // Chegando por baixo (link #contact, página recarregada no meio): os cartões aparecem ao subir também.
        onEnterBack: (lote) => gsap.to(lote, { y: 0, opacity: 1, rotateX: 0, stagger: 0.05, duration: 0.8, ease: 'expo.out', overwrite: true }),
      });
      $$('.habilidade .skills li').forEach((li, i) => {
        gsap.from(li, {
          scale: 0.6,
          opacity: 0,
          duration: 0.6,
          delay: (i % 4) * 0.05,
          ease: 'back.out(2)',
          scrollTrigger: { trigger: li.closest('.habilidade'), start: 'top 85%' },
        });
      });

      // Faixa: cada linha corre sem parar; a velocidade da rolagem acelera, troca o sentido e inclina.
      const faixa = $('.faixa');
      faixa.classList.add('faixa-gsap');
      const laços = $$('.faixa-linha', faixa).map((linha) => {
        const trilhos = $$('.faixa-trilho', linha);
        const reversa = linha.classList.contains('reversa');
        return gsap.fromTo(trilhos, { xPercent: reversa ? -100 : 0 }, { xPercent: reversa ? 0 : -100, duration: 38, ease: 'none', repeat: -1 });
      });
      const inclinar = gsap.quickTo(faixa, 'skewX', { duration: 0.5, ease: 'power3' });
      let sentido = 1;
      ScrollTrigger.create({
        trigger: faixa,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          const v = self.getVelocity();
          if (Math.abs(v) > 30) sentido = v > 0 ? 1 : -1;
          const rapidez = 1 + Math.min(Math.abs(v) / 260, 6);
          laços.forEach((l) => gsap.to(l, { timeScale: rapidez * sentido, duration: 0.25, overwrite: true }));
          inclinar(gsap.utils.clamp(-8, 8, v / -220));
        },
        onLeave: () => inclinar(0),
        onLeaveBack: () => inclinar(0),
      });
      // Quando a rolagem para, volta à velocidade normal (no último sentido).
      const acalmar = () => laços.forEach((l) => gsap.to(l, { timeScale: sentido, duration: 1.2, overwrite: true }));
      ScrollTrigger.addEventListener('scrollEnd', acalmar);
      limpar.push(() => {
        ScrollTrigger.removeEventListener('scrollEnd', acalmar);
        laços.forEach((l) => l.kill());
        faixa.classList.remove('faixa-gsap');
      });

      // ---------- 7. Projetos ----------
      const vitrine = $('#vitrine');
      const trilho = $('.trilho', vitrine);
      const paineis = $$('.trilho > li', vitrine);
      const projetos = paineis.filter((p) => p.classList.contains('projeto'));

      // Clima escuro: a seção escurece e assume a cor do projeto que está na tela (cores no HTML: data-fundo / data-acento).
      // Uma camada de fundo por projeto, trocadas só por opacidade (a placa de vídeo faz; nada é redesenhado).
      // Antes a cor era animada por variável CSS: redesenhava a seção e as sombras a cada quadro e travava PC leve.
      vitrine.classList.add('imersiva');
      const fundos = document.createElement('div');
      fundos.className = 'vitrine-fundos';
      fundos.setAttribute('aria-hidden', 'true');
      const camadas = paineis.map((p) => {
        const c = document.createElement('i');
        c.style.cssText = `--f:${p.dataset.fundo};--a:${p.dataset.acento}`;
        fundos.append(c);
        return c;
      });
      vitrine.prepend(fundos);
      limpar.push(() => {
        vitrine.classList.remove('imersiva');
        fundos.remove();
        vitrine.style.removeProperty('--p-acento');
      });
      let corAtual = null;
      const tingir = (p) => {
        if (!p || p === corAtual) return;
        corAtual = p;
        camadas.forEach((c, i) => c.classList.toggle('ativa', paineis[i] === p));
        vitrine.style.setProperty('--p-acento', p.dataset.acento); // só a barrinha de progresso usa
      };
      tingir(paineis[0]);

      // Entrada estilo Mercedes: a seção nasce como um cartão arredondado no meio e se abre até a tela inteira.
      gsap.fromTo(
        vitrine,
        { clipPath: 'inset(8% 6% 8% 6% round 40px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 0px)',
          ease: 'none',
          scrollTrigger: { trigger: vitrine, start: 'top bottom', end: 'top top', scrub: true },
        },
      );

      // Nome de cada projeto: as letras sobem da máscara, uma depois da outra.
      projetos.forEach((p) => {
        const h3 = $('h3', p);
        if (!h3.dataset.dividido) {
          const nome = h3.textContent;
          h3.setAttribute('aria-label', nome);
          h3.innerHTML = [...nome]
            .map((ch) => (ch === ' ' ? ' ' : `<span class="letra-mascara" aria-hidden="true"><span class="letra">${ch}</span></span>`))
            .join('');
          h3.dataset.dividido = '1';
        }
      });

      let extraPreso = () => 0; // quanto a seção fica presa (só no desktop)
      if (desktop) {
        vitrine.classList.add('corre'); // CSS do trilho horizontal
        limpar.push(() => vitrine.classList.remove('corre'));
        const distancia = () => trilho.scrollWidth - document.documentElement.clientWidth;
        extraPreso = distancia;
        // Fração da corrida em que cada painel fica no centro da tela.
        const posicoes = () => {
          const meio = document.documentElement.clientWidth / 2;
          return paineis.map((p) => gsap.utils.clamp(0, 1, (p.offsetLeft + p.offsetWidth / 2 - meio) / distancia()));
        };
        const corrida = gsap.to(trilho, {
          x: () => -distancia(),
          ease: 'none',
          scrollTrigger: {
            trigger: vitrine,
            start: 'top top',
            end: () => `+=${distancia()}`,
            // O Lenis já suaviza a rolagem: um scrub curto acompanha sem ficar "boiando" depois de parar.
            // Encaixe feito à mão logo abaixo (o snap do ScrollTrigger briga com o Lenis).
            scrub: 0.5,
            pin: true,
            invalidateOnRefresh: true,
          },
        });
        // Encaixe em "pulos": quando a rolagem para no meio da corrida, a página vai até o painel mais certo e o
        // deixa no centro. Resistência: só passa para o vizinho se o gesto andou mais que LIMIAR de um painel;
        // menos que isso, volta para onde estava. Pedido do dono (15/12): 4 paradas (3 projetos + Acervo).
        // Nas pontas (antes do 1º e depois do último) não faz nada: a página segue rolando para fora da seção.
        if (lenis) {
          const LIMIAR = 0.12; // ~2 cliques da roda do mouse
          const st = corrida.scrollTrigger;
          const pxDe = (f) => st.start + (st.end - st.start) * f;
          // Posição em "painéis" (0 = 1º centrado, 1 = 2º...), com fração.
          const emPaineis = (y, c) => {
            const f = (y - st.start) / (st.end - st.start);
            if (f <= c[0]) return 0;
            for (let i = 0; i < c.length - 1; i++) if (f <= c[i + 1]) return i + (f - c[i]) / (c[i + 1] - c[i] || 1);
            return c.length - 1;
          };
          let ancora = 0; // painel onde o gesto começou
          let gesto = false;
          let espera = null;
          const encaixar = () => {
            gesto = false;
            const y = lenis.scroll;
            if (y <= st.start + 1 || y >= st.end - 1) {
              ancora = y >= st.end - 1 ? paineis.length - 1 : 0;
              return;
            }
            const c = posicoes();
            const pos = emPaineis(y, c);
            const d = pos - ancora;
            let alvo = Math.abs(d) < LIMIAR ? ancora : Math.abs(d) < 1 ? ancora + Math.sign(d) : Math.round(pos);
            alvo = gsap.utils.clamp(0, paineis.length - 1, alvo);
            ancora = alvo;
            const destino = pxDe(c[alvo]);
            if (Math.abs(destino - y) < 2) return;
            encaixando = true;
            lenis.scrollTo(destino, {
              duration: 0.85,
              easing: (t) => 1 - Math.pow(1 - t, 4),
              onComplete: () => (encaixando = false),
            });
          };
          // Gesto do usuário (roda, toque): marca de onde partiu e cancela um encaixe em andamento.
          const aoGesto = () => {
            encaixando = false;
            if (!gesto) {
              gesto = true;
              const y = lenis.scroll;
              if (y > st.start && y < st.end) ancora = Math.round(emPaineis(y, posicoes()));
            }
          };
          const aoRolarTrilho = () => {
            if (encaixando) return;
            clearTimeout(espera);
            espera = setTimeout(encaixar, 150);
          };
          const tirarGesto = lenis.on('virtual-scroll', aoGesto);
          const tirarRolar = lenis.on('scroll', aoRolarTrilho);
          limpar.push(() => {
            clearTimeout(espera);
            tirarGesto?.();
            tirarRolar?.();
          });
        }
        gsap.fromTo('.vitrine-barra i', { scaleX: 0 }, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: vitrine, start: 'top top', end: () => `+=${distancia()}`, scrub: true, invalidateOnRefresh: true },
        });

        paineis.forEach((p, i) => {
          const primeiro = i === 0;
          // Gatilho "o painel chegou": o primeiro chega com a rolagem normal (antes do trilho andar).
          const chegou = (inicio) => (primeiro ? { trigger: vitrine, start: 'top 55%' } : { trigger: p, containerAnimation: corrida, start: inicio });

          // A cor muda quando o meio do painel passa pelo meio da tela (nos dois sentidos).
          ScrollTrigger.create({
            trigger: p,
            containerAnimation: corrida,
            start: 'left 55%',
            end: 'right 55%',
            onToggle: (self) => self.isActive && tingir(p),
          });

          const janela = $('.projeto-imagem .janela', p);
          if (janela) {
            // Chegada da imagem: o primeiro projeto sobe inclinado (como a janela do topo); os outros deslizam
            // um pouco mais devagar que a corrida (profundidade), menores e meio apagados, e assentam. Sem giro 3D.
            gsap.fromTo(
              janela,
              primeiro
                ? { y: 140, rotateX: 22, scale: 0.86, opacity: 0.2, transformPerspective: 1400, transformOrigin: '50% 100%' }
                : { xPercent: 14, scale: 0.92, opacity: 0.35, transformOrigin: '0% 50%' },
              {
                y: 0,
                xPercent: 0,
                rotateX: 0,
                scale: 1,
                opacity: 1,
                ease: 'power2.out',
                scrollTrigger: primeiro
                  ? { trigger: vitrine, start: 'top 90%', end: 'top 5%', scrub: 0.6 }
                  : { trigger: p, containerAnimation: corrida, start: 'left 105%', end: 'left 45%', scrub: 0.4 },
              },
            );
          }
          const letras = $$('.letra', p);
          if (letras.length) {
            gsap.from(letras, { yPercent: 110, rotate: 8, stagger: 0.035, duration: 1.1, ease: 'expo.out', scrollTrigger: chegou('left 65%') });
          }
          gsap.from($$('.projeto-texto > :not(h3), .acervo > *', p), {
            y: 50,
            opacity: 0,
            stagger: 0.06,
            duration: 1,
            ease: 'expo.out',
            scrollTrigger: chegou('left 70%'),
          });
        });

        // Teclado: focar um link de um projeto fora da tela leva a rolagem até ele.
        const aoFocar = (e) => {
          const p = e.target.closest('.trilho > li');
          if (!p) return;
          vitrine.scrollLeft = 0; // o navegador tenta rolar o contêiner por conta própria; a rolagem é da página
          const st = corrida.scrollTrigger;
          const fracao = posicoes()[paineis.indexOf(p)];
          // Depois do quadro atual: o navegador também rola sozinho ao focar, e a nossa posição tem de vencer.
          requestAnimationFrame(() => rolarAte(st.start + (st.end - st.start) * fracao, true));
        };
        vitrine.addEventListener('focusin', aoFocar);
        limpar.push(() => vitrine.removeEventListener('focusin', aoFocar));
      } else {
        paineis.forEach((p) => {
          ScrollTrigger.create({ trigger: p, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => self.isActive && tingir(p) });
          const janela = $('.projeto-imagem .janela', p);
          if (janela) {
            // Celular/tablet: a imagem sobe inclinada e assenta reta (como a janela do topo).
            gsap.fromTo(
              janela,
              { y: 90, rotateX: 20, scale: 0.88, opacity: 0.2, transformPerspective: 1000, transformOrigin: '50% 100%' },
              { y: 0, rotateX: 0, scale: 1, opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: janela, start: 'top bottom', end: 'top 45%', scrub: 0.5 } },
            );
          }
          const letras = $$('.letra', p);
          if (letras.length) gsap.from(letras, { yPercent: 110, stagger: 0.03, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 60%' } });
          gsap.from($$('.projeto-texto > :not(h3), .acervo', p), { y: 50, opacity: 0, stagger: 0.05, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 75%' } });
        });
      }

      // A barra do topo vira vidro escuro enquanto passa por cima da seção escura. No desktop a seção fica presa:
      // o trecho dura a altura da seção mais a corrida horizontal (o .pin-spacer não serve: o GSAP o zera durante o refresh).
      const alturaEscura = () => vitrine.offsetHeight + extraPreso();
      ScrollTrigger.create({
        trigger: vitrine,
        start: 'top 80px',
        end: () => `+=${alturaEscura()}`,
        invalidateOnRefresh: true,
        toggleClass: { targets: '.barra', className: 'sobre-escuro' },
      });
      limpar.push(() => $('.barra').classList.remove('sobre-escuro'));

      // ---------- 8. Contato e rodapé ----------
      // A faixa azul do contato abre das bordas até ocupar a largura toda.
      gsap.fromTo(
        '#contact',
        { clipPath: 'inset(0% 5% 0% 5% round 40px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '#contact', start: 'top bottom', end: 'top 30%', scrub: true } },
      );
      gsap.from('.contato', {
        y: 120,
        opacity: 0,
        duration: 1.3,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.contato', start: 'top 90%' },
      });
      gsap.from('.rodape-nome span', {
        yPercent: 100,
        ease: 'none',
        scrollTrigger: { trigger: '.rodape', start: 'top bottom', end: 'bottom bottom', scrub: true },
      });
      gsap.from('.rodape nav a', {
        y: 40,
        opacity: 0,
        stagger: 0.07,
        duration: 1,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.rodape', start: 'top 85%' },
      });

      // ---------- 9. Cursor e ímã ----------
      if (mouse) {
        const bola = $('.cursor-bola');
        const irX = gsap.quickTo(bola, 'x', { duration: 0.35, ease: 'power3' });
        const irY = gsap.quickTo(bola, 'y', { duration: 0.35, ease: 'power3' });
        const mover = (e) => {
          irX(e.clientX);
          irY(e.clientY);
          bola.classList.add('visivel');
          bola.classList.toggle('sobre-link', !!e.target.closest('a, button, input, textarea, label'));
        };
        const sair = () => bola.classList.remove('visivel');
        addEventListener('pointermove', mover, { passive: true });
        document.documentElement.addEventListener('pointerleave', sair);
        limpar.push(() => {
          removeEventListener('pointermove', mover);
          document.documentElement.removeEventListener('pointerleave', sair);
          bola.classList.remove('visivel', 'sobre-link');
        });

        // Botões grandes puxam levemente em direção ao mouse.
        $$('.ima').forEach((b) => {
          const bx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' });
          const by = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
          const puxar = (e) => {
            const r = b.getBoundingClientRect();
            bx((e.clientX - r.left - r.width / 2) * 0.3);
            by((e.clientY - r.top - r.height / 2) * 0.4);
          };
          const soltar = () => {
            bx(0);
            by(0);
          };
          b.addEventListener('pointermove', puxar);
          b.addEventListener('pointerleave', soltar);
          limpar.push(() => {
            b.removeEventListener('pointermove', puxar);
            b.removeEventListener('pointerleave', soltar);
          });
        });
      }

      // ---------- 10. Fio de sinal ----------
      // Uma trilha fina na margem esquerda de cada seção, como um fio de circuito: entra pelo alto, passa por um nó
      // ao lado do título (que acende e liga um ramo até ele) e segue até o fim da seção. Desenha com a rolagem, com
      // um pacote de luz na ponta. Só desktop com movimento (sem isso não existe). Decorativo (aria-hidden).
      if (desktop) {
        const NS = 'http://www.w3.org/2000/svg';
        const fios = [
          ['#about', null],
          ['#projects', '.titulo-secao'], // nos projetos o fio para no título: depois vem o trilho preso
          ['#contact', null],
        ];
        fios.forEach(([sel, ateSel]) => {
          const secao = $(sel);
          const titulo = $('.olho', secao);
          if (!secao || !titulo) return;
          const svg = document.createElementNS(NS, 'svg');
          svg.setAttribute('class', 'fio');
          svg.setAttribute('aria-hidden', 'true');
          svg.innerHTML = '<path class="fio-trilha"/><path class="fio-sinal"/><path class="fio-ramo"/><circle class="fio-no" r="5"/><circle class="fio-pacote" r="3.5"/>';
          secao.prepend(svg);
          const [trilha, sinal, ramo, no, pacote] = svg.children;
          let comprimento = 1;
          let noEm = 0.3; // fração do fio onde fica o nó
          const montar = () => {
            const rs = secao.getBoundingClientRect();
            const rt = titulo.getBoundingClientRect();
            const fim = ateSel ? $(ateSel, secao).getBoundingClientRect().bottom - rs.top : rs.height;
            const x = Math.round((rt.left - rs.left) / 2);
            const yNo = Math.round(rt.top - rs.top + Math.min(rt.height / 2, 70));
            svg.setAttribute('width', x + 40);
            svg.setAttribute('height', Math.round(fim));
            svg.setAttribute('viewBox', `0 0 ${x + 40} ${Math.round(fim)}`);
            const d = `M${x} 0V${Math.round(fim)}`;
            trilha.setAttribute('d', d);
            sinal.setAttribute('d', d);
            ramo.setAttribute('d', `M${x} ${yNo}H${Math.round(rt.left - rs.left - 14)}`);
            no.setAttribute('cx', x);
            no.setAttribute('cy', yNo);
            comprimento = Math.max(1, fim);
            noEm = yNo / comprimento;
            sinal.style.strokeDasharray = comprimento;
            const lr = ramo.getTotalLength();
            ramo.style.strokeDasharray = lr;
            ramo.dataset.l = lr;
          };
          montar();
          const pintar = (p) => {
            sinal.style.strokeDashoffset = comprimento * (1 - p);
            const pt = sinal.getPointAtLength(comprimento * p);
            pacote.setAttribute('cx', pt.x);
            pacote.setAttribute('cy', pt.y);
            pacote.style.opacity = p > 0.002 && p < 0.998 ? 1 : 0;
            const aceso = p >= noEm;
            no.classList.toggle('aceso', aceso);
            ramo.style.strokeDashoffset = aceso ? 0 : ramo.dataset.l;
          };
          const st = ScrollTrigger.create({
            trigger: secao,
            start: 'top 75%',
            end: () => (ateSel ? `+=${$(ateSel, secao).getBoundingClientRect().bottom - secao.getBoundingClientRect().top}` : 'bottom 75%'),
            invalidateOnRefresh: true,
            onRefresh: (self) => {
              montar();
              pintar(self.progress);
            },
            onUpdate: (self) => pintar(self.progress),
          });
          pintar(st.progress);
          const aoTrocar = () => requestAnimationFrame(() => {
            montar();
            pintar(st.progress);
          });
          document.addEventListener('idioma-trocado', aoTrocar);
          limpar.push(() => {
            document.removeEventListener('idioma-trocado', aoTrocar);
            svg.remove();
          });
        });
      }

      return () => limpar.forEach((f) => f());
    },
  );

  // Imagens e fonte mudam alturas: recalcula as posições quando tudo carregou.
  addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
