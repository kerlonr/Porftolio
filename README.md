<div align="center">

# 💼 Portfólio — Kerlon Ribeiro

**Site pessoal para me apresentar e mostrar meus principais projetos e experiências.**

[![Site](https://img.shields.io/badge/Acessar_site-kerlonr.com.br-799EEB?style=for-the-badge&logo=googlechrome&logoColor=white)](https://kerlonr.com.br)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

</div>

---

## Sobre

Página única com quem eu sou, o que eu sei fazer, os projetos em destaque e formas de contato.
Feita em **HTML, CSS e JavaScript puros**, sem framework e sem build.

## Visão Geral

O site tem:

- apresentação com efeito de digitação
- seção **Sobre mim** com experiências e habilidades
- **projetos em destaque** com links
- **currículo em PDF** para download
- **dois idiomas** (inglês e português), com troca por botão e escolha lembrada no navegador
- contato e redes sociais

## Estrutura

```text
.
|-- index.html                 página única (textos em inglês)
|-- css/style.css
|-- scripts/
|   |-- main.js                idioma, efeito de digitação e interações
|   |-- textos.js              textos em português (chave → texto)
|   `-- checar-textos.mjs      confere se toda chave do HTML tem tradução
`-- assets/files/Curriculum.pdf
```

## Rodando Localmente

Basta abrir o `index.html` no navegador, ou servir a pasta:

```bash
python -m http.server 8000
```

### Traduções

Os textos em inglês ficam no próprio HTML, marcados com `data-i18n="chave"`. Os textos em
português ficam em `scripts/textos.js`. Antes de publicar, confira se nada ficou sem tradução:

```bash
node scripts/checar-textos.mjs
```
