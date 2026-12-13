// Movimento ligado à rolagem: GSAP + ScrollTrigger (animações) e Lenis (rolagem suave).
// Regras:
//   - Tudo fica dentro de gsap.matchMedia: com "menos movimento" no sistema, nada daqui roda (sem Lenis, sem pinos).
//   - Só gsap.from/fromTo: o CSS nunca esconde conteúdo. Se este arquivo ou as bibliotecas falharem, o site aparece inteiro.
//   - Pinos e trilho horizontal só no desktop (>= 1001px). No celular as seções são uma pilha normal.
//
//   1. Rolagem suave (Lenis) e links internos
//   2. Barra do topo (fundo ao rolar, some ao descer e volta ao subir)
//   3. Topo: entrada do título e saída ao rolar
//   4. Palco: a janela cresce e se endireita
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
      let ultimoY = scrollY;
      const aoRolar = () => {
        const y = scrollY;
        const descendo = y > ultimoY + 2;
        const subindo = y < ultimoY - 2;
        if (descendo && y > 240 && !barra.contains(document.activeElement)) barra.classList.add('escondida');
        else if (subindo || y < 240) barra.classList.remove('escondida');
        ultimoY = y;
      };
      addEventListener('scroll', aoRolar, { passive: true });
      limpar.push(() => {
        removeEventListener('scroll', aoRolar);
        barra.classList.remove('escondida');
      });

      // ---------- 3. Topo ----------
      const entrada = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.4 } });
      entrada
        .from('.rede', { opacity: 0, duration: 2, ease: 'power2.out' }, 0)
        .from('.home-quem', { y: 24, opacity: 0 }, 0.1)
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
      const janela = $('.palco .janela');
      if (desktop) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: '.palco', start: 'top top', end: '+=110%', scrub: 1, pin: true, anticipatePin: 1 },
        });
        tl.fromTo(janela, { rotateX: 32, scale: 0.68, yPercent: 8 }, { rotateX: 0, scale: 1, yPercent: 0, ease: 'power2.out', duration: 1 })
          .from('.app-item, .app-rotulo', { x: -24, opacity: 0, stagger: 0.04, duration: 0.4 }, 0.45)
          .to({}, { duration: 0.35 }); // fica parada um instante antes de soltar
      } else {
        gsap.fromTo(
          janela,
          { rotateX: 22, scale: 0.9 },
          { rotateX: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.palco', start: 'top bottom', end: 'top 25%', scrub: true } },
        );
      }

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
      gsap.fromTo(
        '.retrato img',
        { scale: 1.25, yPercent: -6 },
        { scale: 1, yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.retrato', start: 'top bottom', end: 'bottom top', scrub: true } },
      );
      $$('.habilidade .chips li').forEach((li, i) => {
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
      if (desktop) {
        vitrine.classList.add('corre'); // CSS do trilho horizontal
        limpar.push(() => vitrine.classList.remove('corre'));
        const distancia = () => trilho.scrollWidth - document.documentElement.clientWidth;
        // Fração da corrida em que cada painel fica alinhado à margem esquerda.
        const posicoes = () => {
          const margem = parseFloat(getComputedStyle(trilho).paddingLeft);
          return paineis.map((p) => gsap.utils.clamp(0, 1, (p.offsetLeft - margem) / distancia()));
        };
        const corrida = gsap.to(trilho, {
          x: () => -distancia(),
          ease: 'none',
          scrollTrigger: {
            trigger: vitrine,
            start: 'top top',
            end: () => `+=${distancia()}`,
            scrub: 1,
            pin: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            // Encaixe: ao parar de rolar, a corrida assenta no painel mais próximo (nunca fica meio a meio).
            snap: {
              snapTo: (v) => gsap.utils.snap(posicoes(), v),
              duration: { min: 0.25, max: 0.7 },
              delay: 0.08,
              inertia: false, // encaixa onde a rolagem parou (sem prever pela velocidade; o salto do foco do teclado não passa do ponto)
              ease: 'power2.inOut',
            },
          },
        });
        gsap.fromTo('.vitrine-barra i', { scaleX: 0 }, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: vitrine, start: 'top top', end: () => `+=${distancia()}`, scrub: true, invalidateOnRefresh: true },
        });

        paineis.forEach((p, i) => {
          const img = $('.janela img', p);
          if (img) {
            gsap.fromTo(img, { xPercent: -7, scale: 1.16 }, {
              xPercent: 7,
              scale: 1.16,
              ease: 'none',
              scrollTrigger: { trigger: p, containerAnimation: corrida, start: 'left right', end: 'right left', scrub: true },
            });
          }
          gsap.from($$('.projeto-texto > *, .acervo > *', p), {
            y: 50,
            opacity: 0,
            stagger: 0.06,
            duration: 1,
            ease: 'expo.out',
            // O primeiro já está na tela antes do trilho andar: entra com a rolagem normal.
            scrollTrigger: i === 0 ? { trigger: vitrine, start: 'top 70%' } : { trigger: p, containerAnimation: corrida, start: 'left 75%' },
          });
          if (i === 0) return;
          gsap.fromTo($('.projeto-imagem, .acervo', p), { rotateY: -14, scale: 0.86 }, {
            rotateY: 0,
            scale: 1,
            ease: 'none',
            scrollTrigger: { trigger: p, containerAnimation: corrida, start: 'left right', end: 'center center', scrub: true },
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
          gsap.from(p, { y: 70, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 88%' } });
        });
      }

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
          bola.classList.toggle('sobre-link', !!e.target.closest('a, button, .chips li, input, textarea, label'));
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

      return () => limpar.forEach((f) => f());
    },
  );

  // Imagens e fonte mudam alturas: recalcula as posições quando tudo carregou.
  addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
