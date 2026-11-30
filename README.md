# erickcardoso1.github.io

Portfólio pessoal de **Erick Cardoso**, engenheiro de software. Tema escuro, fontes pixel e uma cena 3D com física: cubos de tecnologia e objetos (console retrô, mascote do Claude Code, café, joystick, disquete) flutuam ao redor da foto e caem com gravidade conforme a rolagem.

**No ar:** https://erickcardoso.dev/

## Stack

- HTML, CSS e JavaScript puros (sem build): basta servir os arquivos estáticos.
- [Three.js](https://threejs.org/) 0.170 (render 3D) e [cannon-es](https://github.com/pmndrs/cannon-es) 0.20 (física), carregados via import map do jsDelivr.
- Fontes: Press Start 2P e Jersey 10 (pixel), Geist e Geist Mono (texto), via Google Fonts.

## Estrutura

```
index.html            página única (herói + stack, sobre, projetos, links, contato)
404.html              página de erro com um minijogo da cobrinha
assets/css/style.css  sistema visual (tokens, layout, componentes)
assets/js/main.js     rolagem, navegação, revelações, cópia de e-mail, easter eggs
assets/js/scene.js    cena 3D: modelos, física, hover com balão explicativo
assets/icons/         logos originais em SVG (ver CREDITS.md)
assets/img/           retrato, imagem OG e ícones do site
```

## Rodar localmente

Os módulos ES não carregam via `file://`, então use um servidor local:

```powershell
python -m http.server 5173
```

Depois, abra http://localhost:5173.

## Trocar a foto

O retrato fica em `assets/img/portrait-640.webp`, `portrait-878.webp` e `portrait-1320.webp` (versão ampliada e nitidez reforçada para telas de alta densidade), **com fundo transparente**. A pessoa deve olhar para a esquerda, na direção do nome.

1. Recorte o fundo (por exemplo, com [rembg](https://github.com/danielgatis/rembg)) e espelhe a imagem, se preciso.
2. Exporte com 640 px e com a largura original (hoje 878 px), atualizando os nomes no index.html se mudar.
3. Se a proporção mudar (a atual é 878×714, horizontal), atualize `--pr` e `aspect-ratio` em `.hero__portrait` (style.css) e os atributos `width`/`height` da `<img>` no index.html.
4. Os objetos 3D leem a silhueta (transparência) da foto automaticamente e nunca ficam por cima dela; não é preciso ajustar nada no scene.js.

## Editar tecnologias

- Cubos 3D: lista `TECHS` em `assets/js/scene.js` (logo em `assets/icons/<nome>.svg`, cor do cubo e descrição do balão).
- Lista em texto (chips) e marquee: no `index.html`.

## Easter eggs

- Passar o mouse no logo **ec** faz os objetos pularem.
- Digitar `gravidade` inverte a gravidade por 4 segundos.
- Código Konami (↑ ↑ ↓ ↓ ← → ← → B A).
- A página 404 tem um jogo da cobrinha.

## Acessibilidade e desempenho

- Com `prefers-reduced-motion`, a cena fica estática e não há coreografia de rolagem.
- A cena 3D é decorativa (`aria-hidden`); a lista de tecnologias existe em texto.
- O canvas 3D só renderiza quando o herói está visível e quando algo se move.
- SEO: metatags, Open Graph, JSON-LD (`ProfilePage`/`Person`), `robots.txt` e `sitemap.xml`.

## Analytics e SEO

- **Google Analytics 4 e Microsoft Clarity**: preencha os IDs em `assets/js/analytics.js` (vazio = desligado). Os scripts carregam depois da página e respeitam o "Não rastrear".
- **Google Search Console**: verificado pela meta `google-site-verification` no `index.html` e pelo arquivo `googlecabe4e12032d9408.html` na raiz (não apague). Envie `https://erickcardoso.dev/sitemap.xml` no painel.
- **Arquivos**: `sitemap.xml`, `robots.txt` e `llms.txt` (resumo do site para ferramentas de IA) na raiz.

## Deploy (GitHub Pages)

Em **Settings → Pages**, selecione **Deploy from a branch**, com a branch `main` e a pasta `/ (root)`. O arquivo `.nojekyll` já está no repositório.

## Licença

Código sob licença MIT (veja `LICENSE`). Os logos de tecnologias e o mascote do Claude Code pertencem aos respectivos donos e aparecem apenas para indicar as ferramentas que uso (veja `assets/icons/CREDITS.md`).
