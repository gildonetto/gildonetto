// Desenha os cartões do README em SVG, com os dados públicos do GitHub.
// Uso: node scripts/cartoes.mjs   (não precisa instalar nada)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const USUARIO = "gildonetto";
const FORA = new Set([USUARIO]); // o repositório do perfil não conta: seria este script se contando
const LINHAS = 8; // linhas da nota; a última junta o que sobrou
const SEMANAS = 13;

const TEMAS = {
  light: { texto: "#262272", fraco: "#5f5b9c", linha: "#b9b7d8", cores: ["#262272", "#ffd84a", "#ffa9bf", "#9cc6f5", "#8f8ae0", "#ffc9a3", "#a9dcc0", "#cfcde6"] },
  dark: { texto: "#efedff", fraco: "#aaa6dc", linha: "#4a4780", cores: ["#6a63e8", "#ffec85", "#ffb9cb", "#a9cef7", "#a7a2f0", "#ffcfae", "#b2e2c8", "#d9d7ee"] },
};
const TINTA = "#262272"; // escrita em cima do papel colorido, igual nos dois temas
const CARIMBO = "#d0142c";
const CANARIO = "#ffec85";

const IDIOMAS = {
  en: {
    num: (n, casas = 2) => n.toFixed(casas),
    titulo: ["I turn ideas into", "websites, apps and systems."],
    total: "Total",
    folhas: ["Websites", "Apps", "Systems"],
    heroi: "I turn ideas into websites, apps and systems.",
    fonte: (n) => `Code in my ${n} public repositories, by size`, outras: "Other",
    atividade: (n) => n === 1 ? "contribution" : "contributions", periodo: "in the last 12 months", semanas: `Last ${SEMANAS} weeks, one slip per contribution`,
    meses: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  },
  pt: {
    num: (n, casas = 2) => n.toFixed(casas).replace(".", ","),
    titulo: ["Transformo ideias em", "sites, apps e sistemas."],
    total: "Total",
    folhas: ["Sites", "Apps", "Sistemas"],
    heroi: "Transformo ideias em sites, apps e sistemas.",
    fonte: (n) => `Código dos meus ${n} repositórios públicos, por tamanho`, outras: "Outras",
    atividade: (n) => n === 1 ? "contribuição" : "contribuições", periodo: "nos últimos 12 meses", semanas: `Últimas ${SEMANAS} semanas, uma via por contribuição`,
    meses: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
  },
};

// ---------- letras ----------
// O GitHub mostra SVG como imagem, sem fonte de fora. Cada letra vira desenho.
const LETRAS = JSON.parse(readFileSync(new URL("letras.json", import.meta.url), "utf8"));
const r1 = (n) => Math.round(n * 10) / 10;

/** Posição de cada letra. Com `tabular`, todo algarismo ocupa a mesma largura e as colunas alinham. */
function compor(frase, estilo, tamanho, tabular) {
  const { g, k } = LETRAS[estilo], e = tamanho / 1000;
  const casa = Math.max(..."0123456789".split("").map((c) => g[c][0]));
  const letras = [...frase];
  let x = 0;
  const postas = letras.map((c, i) => {
    if (!g[c]) throw new Error(`A letra "${c}" não está em letras.json`);
    const algarismo = tabular && /\d/.test(c);
    const largura = algarismo ? casa : g[c][0];
    const posta = { d: g[c][1], x: (x + (largura - g[c][0]) / 2) * e };
    x += largura + (k[c + letras[i + 1]] ?? 0);
    return posta;
  });
  return { postas, largura: x * e, e };
}
const medir = (frase, estilo, tamanho, tabular = false) => compor(frase, estilo, tamanho, tabular).largura;

function escrever(frase, x, y, tamanho, estilo, cor, { lado = "inicio", tabular = false } = {}) {
  const { postas, largura, e } = compor(frase, estilo, tamanho, tabular);
  const x0 = lado === "fim" ? x - largura : lado === "meio" ? x - largura / 2 : x;
  const d = postas.map((p) => {
    let horizontal = false;
    return p.d.replace(/-?\d+/g, (n) => {
      horizontal = !horizontal;
      return horizontal ? r1(x0 + p.x + n * e) : r1(y - n * e);
    });
  }).join("");
  return `<path fill="${cor}" d="${d}"/>`;
}

// ---------- papel ----------
/** Folha com picote nas laterais, como no talão do portfólio. */
function folha(x, y, l, a, cor, raio = 7) {
  if (l < raio * 5) return `<rect x="${r1(x)}" y="${y}" width="${r1(l)}" height="${a}" fill="${cor}"/>`;
  const furos = Math.max(1, Math.floor(a / (raio * 3.4))), passo = a / furos, reto = (passo - raio * 2) / 2;
  const desce = `v${r1(reto)}a${raio} ${raio} 0 0 0 0 ${raio * 2}v${r1(reto)}`.repeat(furos);
  const sobe = `v${r1(-reto)}a${raio} ${raio} 0 0 0 0 ${-raio * 2}v${r1(-reto)}`.repeat(furos);
  return `<path fill="${cor}" d="M${r1(x)} ${y}h${r1(l)}${desce}h${r1(-l)}${sobe}z"/>`;
}

function svg(largura, altura, titulo, corpo, css = "") {
  const seguro = titulo.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  // Parado, o desenho já está completo. O movimento só entra para quem não pediu menos animação.
  const estilo = css ? `<style>@media (prefers-reduced-motion:no-preference){${css}}</style>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}" width="${largura}" height="${altura}" role="img" aria-label="${seguro}"><title>${seguro}</title>${estilo}${corpo}</svg>\n`;
}

// ---------- abertura ----------
/** As três folhas: um site, um app e um sistema, cada um desenhado em linha. */
export function ideias(t, topo = 0) {
  const L = 1280, vao = 14, lf = (L - vao * 2) / 3, af = 306;
  const atrasos = new Set();
  const traco = (d, atraso) => (atrasos.add(atraso), `<path class="d d${atraso * 10}" pathLength="1" d="${d}"/>`);
  const caixa = (x, y, l, a, r) => `M${x + r} ${y}h${l - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${a - r * 2}a${r} ${r} 0 0 1 ${-r} ${r}h${r * 2 - l}a${r} ${r} 0 0 1 ${-r} ${-r}v${r * 2 - a}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const desenhos = [
    // site: janela do navegador, título, botão e uma foto
    [traco(caixa(30, 30, 357, 186, 12), 0) + traco("M30 66h357", 0.3) + traco("M48 48h.1M66 48h.1M84 48h.1", 0.4) + traco("M54 98h148M54 126h104", 0.5) + traco("M238 88h126v104h-126zM238 176l38-40 28 28 20-18 40 40", 0.7),
      caixa(52, 154, 104, 38, 6)],
    // app: um celular com uma lista e um aviso chegando
    [traco(caixa(246, 26, 138, 254, 20), 0) + traco("M298 46h34", 0.3) + traco("M268 84h.1M292 84h68M268 122h.1M292 122h50M268 160h.1M292 160h62", 0.5) + traco(caixa(30, 46, 178, 76, 14), 0.7) + traco("M52 74h84M52 98h128", 0.9),
      caixa(266, 216, 98, 40, 20)],
    // sistema: duas telas conversando com o mesmo banco de dados
    [traco(caixa(30, 34, 132, 82, 10), 0) + traco("M76 138h40M96 116v22", 0.2) + traco(caixa(64, 158, 44, 62, 8), 0.3) + traco("M290 64a47 18 0 0 1 94 0a47 18 0 0 1 -94 0v116a47 18 0 0 0 94 0v-116M290 102a47 18 0 0 0 94 0M290 141a47 18 0 0 0 94 0", 0.5) + traco("M162 75h64v47h64M108 195h118v-73", 0.9),
      "M226 108a14 14 0 1 0 .1 0z"],
  ];
  const cores = [CANARIO, "#ffb9cb", "#a9cef7"];
  const corpo = desenhos.map(([linhas, vermelho], i) => {
    const x = r1(i * (lf + vao));
    return `<g transform="translate(${x} ${topo})"><g class="f f${i}">${folha(0, 0, r1(lf), af, cores[i], 8)}` +
      `<g fill="none" stroke="${TINTA}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${linhas}</g>` +
      `<path class="v v${i}" fill="${CARIMBO}" d="${vermelho}"/>${escrever(t.folhas[i], 28, 278, 54, "titulo", TINTA)}</g></g>`;
  }).join("");
  // uma volta de 12 s: as folhas sobem, o desenho se faz, o vermelho entra e tudo espera
  const css = ".f,.v{animation:12s infinite both}.d{stroke-dasharray:1;animation:12s infinite both}" +
    // o atraso fica dentro da volta, para tudo recomeçar junto
    [...atrasos].map((a) => { const p = r1(8 + (a / 12) * 100); return `.d${a * 10}{animation-name:d${a * 10}}@keyframes d${a * 10}{0%,${p}%{stroke-dashoffset:1;opacity:0}${r1(p + 0.1)}%{opacity:1}${r1(p + 10)}%,100%{stroke-dashoffset:0;opacity:1}}`; }).join("") +
    [1, 5, 9].map((p, i) => `.f${i}{animation-name:f${i}}@keyframes f${i}{0%,${p}%{transform:translateY(${af + 20}px);animation-timing-function:cubic-bezier(.2,.9,.3,1)}${p + 6}%,96%{transform:none;animation-timing-function:ease-in}100%{transform:translateY(${af + 20}px)}}`).join("") +
    [26, 30, 34].map((p, i) => `.v{transform-box:fill-box;transform-origin:center}.v${i}{animation-name:v${i}}@keyframes v${i}{0%,${p}%{transform:scale(0)}${p + 2}%{transform:scale(1.18)}${p + 3.5}%,100%{transform:none}}`).join("");
  return { corpo, css, L, af };
}

function abertura(t, tema) {
  const L = 1280, corpoTitulo = Math.min(...t.titulo.map((l) => (L - 4) / medir(l, "titulo", 1)));
  const titulo = t.titulo.map((l, i) => escrever(l, 0, corpoTitulo * (0.76 + i * 0.95), corpoTitulo, "titulo", tema.texto)).join("");
  const topo = Math.round(corpoTitulo * 1.95) + 40, { corpo, css, af } = ideias(t, topo);
  return svg(L, topo + af, t.heroi, titulo + corpo, css);
}

// ---------- linguagens ----------
/** Junta as menores em "outras" e arredonda cada linha. O que faltar para 100 vai para a última. */
export function fecharConta(bytes, linhas = LINHAS) {
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  const ordem = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
  const itens = ordem.length > linhas ? [...ordem.slice(0, linhas - 1), [null, ordem.slice(linhas - 1).reduce((s, [, b]) => s + b, 0)]] : ordem;
  // em centésimos inteiros, para a soma não depender de número quebrado
  const partes = itens.map(([nome, b]) => ({ nome, c: Math.round((b / total) * 10000) }));
  const falta = 10000 - partes.reduce((s, p) => s + p.c, 0);
  if (falta) (partes.at(-1).c + falta > 0 ? partes.at(-1) : partes[0]).c += falta;
  return { partes };
}

function linguagens(t, tema, { bytes, repos }) {
  const L = 1280, vao = 6, { partes } = fecharConta(bytes);
  let c = escrever(t.fonte(repos), 0, 38, 40, "texto", tema.fraco);

  // cada linguagem é uma folha do talão, na largura da sua parte
  const y = 72, a = 190, util = L - vao * (partes.length - 1), minimo = 8;
  const total = partes.reduce((s, p) => s + Math.max(minimo, (p.c / 10000) * util), 0);
  let x = 0;
  partes.forEach((p, i) => {
    const l = (Math.max(minimo, (p.c / 10000) * util) / total) * util, cor = tema.cores[i], escrita = i === 0 ? "#ffffff" : TINTA;
    let f = folha(x, y, l, a, cor, 8);
    const nome = p.nome ?? t.outras, grande = t.num(p.c / 100, 0);
    const fimGrande = 30 + medir(grande, "numero", 130), cabe = Math.max(24 + medir(nome, "forte", 38), fimGrande) + 14 < l;
    if (cabe) f += escrever(nome, x + 24, y + 50, 38, "forte", escrita) + escrever(grande, x + 22, y + a - 22, 130, "numero", escrita);
    if (cabe && fimGrande + medir("%", "numero", 64) + 14 < l) f += escrever("%", x + fimGrande, y + a - 22, 64, "numero", escrita);
    c += `<g class="p" style="animation-delay:${(0.1 + i * 0.09).toFixed(2)}s">${f}</g>`;
    x += l + vao;
  });

  // a nota, em duas colunas
  const porColuna = Math.ceil(partes.length / 2), lc = 600, y0 = 330, passo = 62;
  partes.forEach((p, i) => {
    const xc = Math.floor(i / porColuna) * (L - lc), yl = y0 + (i % porColuna) * passo, nome = p.nome ?? t.outras, valor = t.num(p.c / 100);
    const fimNome = xc + 46 + medir(nome, "texto", 40), inicioValor = xc + lc - medir(valor, "forte", 40, true);
    c += `<rect x="${xc}" y="${yl - 28}" width="28" height="28" fill="${tema.cores[i]}"/>` + escrever(nome, xc + 46, yl, 40, "texto", tema.texto);
    c += `<path d="M${r1(fimNome + 14)} ${yl - 3}H${r1(inicioValor - 12)}" stroke="${tema.linha}" stroke-width="3" stroke-dasharray="3 9"/>`;
    c += escrever(valor, xc + lc, yl, 40, "forte", tema.texto, { lado: "fim", tabular: true });
  });
  const yt = y0 + (porColuna - 1) * passo + 36;
  c += `<path d="M0 ${yt}H${L}" stroke="${tema.texto}" stroke-width="3"/>`;
  c += escrever(t.total, 0, yt + 56, 44, "forte", tema.texto) + escrever(`${t.num(100)}%`, L, yt + 56, 44, "forte", tema.texto, { lado: "fim", tabular: true });

  const lista = partes.map((p) => `${p.nome ?? t.outras} ${t.num(p.c / 100)}%`).join(", ");
  return svg(L, yt + 72, `${t.fonte(repos)}: ${lista}.`, c, `.p{animation:p .7s cubic-bezier(.2,.9,.3,1) both}@keyframes p{from{transform:translateY(24px);opacity:0}}`);
}

// ---------- atividade ----------
function atividade(t, tema, { dias, total }) {
  const L = 1280, xg = 470, base = 326, alto = 218;
  const recentes = dias.slice(-SEMANAS * 7);
  const semanas = Array.from({ length: SEMANAS }, (_, i) => {
    const s = recentes.slice(i * 7, i * 7 + 7);
    return { n: s.reduce((a, d) => a + d.n, 0), mes: +s[0].data.slice(5, 7) - 1 };
  });
  let c = escrever(String(total), -4, 176, 236, "numero", tema.texto) + escrever(t.atividade(total), 0, 240, 44, "forte", tema.texto) + escrever(t.periodo, 0, 290, 38, "texto", tema.fraco);
  c += escrever(t.semanas, L, 38, 36, "texto", tema.fraco, { lado: "fim" });

  const vao = 10, l = (L - xg - vao * (SEMANAS - 1)) / SEMANAS, maior = Math.max(1, ...semanas.map((s) => s.n));
  const passo = Math.min(12, alto / maior), via = Math.max(0.6, passo * 0.72), vias = ["#ffd84a", "#ffa9bf", "#9cc6f5"];
  let mesAnterior = -1;
  semanas.forEach((s, i) => {
    const x = xg + i * (l + vao);
    c += `<path d="M${r1(x)} ${base}h${r1(l)}" stroke="${tema.linha}" stroke-width="3"/>`;
    if (s.n) {
      // cada via é uma contribuição; as cores se repetem como no talão: amarela, rosa, azul
      const pilha = vias.map((cor, v) => {
        const d = Array.from({ length: s.n }, (_, k) => k).filter((k) => k % 3 === v).map((k) => `M${r1(x)} ${r1(base - 5 - k * passo)}h${r1(l)}v${-r1(via)}h${-r1(l)}z`).join("");
        return d && `<path fill="${cor}" d="${d}"/>`;
      }).join("");
      c += `<g class="s" style="animation-delay:${(i * 0.06).toFixed(2)}s">${pilha}${escrever(String(s.n), x + l / 2, base - 16 - s.n * passo, 34, "forte", tema.texto, { lado: "meio" })}</g>`;
    }
    if (s.mes !== mesAnterior && (i > 0 || semanas[1].mes === s.mes)) { c += escrever(t.meses[s.mes], x, base + 44, 36, "texto", tema.fraco); mesAnterior = s.mes; }
  });
  return svg(L, base + 58, `${total} ${t.atividade(total)} ${t.periodo}. ${t.semanas}: ${semanas.map((s) => s.n).join(", ")}.`, c, `.s{animation:s .6s cubic-bezier(.2,.9,.3,1) both}@keyframes s{from{transform:translateY(-26px);opacity:0}}`);
}

// ---------- dados ----------
const chave = process.env.GITHUB_TOKEN;
async function buscar(url, opcoes = {}) {
  const resposta = await fetch(url, { ...opcoes, headers: { "User-Agent": "cartoes-readme", ...(chave && { Authorization: `Bearer ${chave}` }) } });
  if (!resposta.ok) throw new Error(`${resposta.status} em ${url}`);
  return resposta;
}

async function buscarLinguagens() {
  const lista = await (await buscar(`https://api.github.com/users/${USUARIO}/repos?per_page=100`)).json();
  const meus = lista.filter((r) => !r.fork && !r.private && !FORA.has(r.name));
  const porRepo = await Promise.all(meus.map(async (r) => (await buscar(r.languages_url)).json()));
  const bytes = {};
  for (const repo of porRepo) for (const [nome, b] of Object.entries(repo)) bytes[nome] = (bytes[nome] ?? 0) + b;
  if (!Object.keys(bytes).length) throw new Error("Nenhuma linguagem encontrada");
  return { bytes, repos: porRepo.filter((r) => Object.keys(r).length).length };
}

async function buscarAtividade() {
  if (chave) {
    const query = `{user(login:"${USUARIO}"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;
    const { data } = await (await buscar("https://api.github.com/graphql", { method: "POST", body: JSON.stringify({ query }) })).json();
    const cal = data?.user?.contributionsCollection.contributionCalendar;
    if (!cal) throw new Error("O GitHub não devolveu o calendário");
    return { total: cal.totalContributions, dias: cal.weeks.flatMap((s) => s.contributionDays).map((d) => ({ data: d.date, n: d.contributionCount })) };
  }
  // sem chave (no computador), lê o calendário público da página do perfil
  const html = await (await buscar(`https://github.com/users/${USUARIO}/contributions`)).text();
  const avisos = Object.fromEntries([...html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], parseInt(m[2]) || 0]));
  const dias = [...html.matchAll(/data-date="([^"]+)"[^>]*?id="([^"]+)"/g)].map((m) => ({ data: m[1], n: avisos[m[2]] ?? 0 })).sort((a, b) => a.data.localeCompare(b.data));
  if (dias.length < SEMANAS * 7) throw new Error("Calendário incompleto");
  return { total: dias.reduce((s, d) => s + d.n, 0), dias };
}

// Se o GitHub falhar, o script para aqui e os cartões de ontem continuam no lugar.
if (process.argv[1]?.endsWith("cartoes.mjs")) {
  const [codigo, dias] = await Promise.all([buscarLinguagens(), buscarAtividade()]);
  const pasta = new URL("../art/", import.meta.url);
  mkdirSync(pasta, { recursive: true });
  for (const [lingua, t] of Object.entries(IDIOMAS)) for (const [nome, tema] of Object.entries(TEMAS)) {
    writeFileSync(new URL(`hero-${lingua}-${nome}.svg`, pasta), abertura(t, tema));
    writeFileSync(new URL(`languages-${lingua}-${nome}.svg`, pasta), linguagens(t, tema, codigo));
    writeFileSync(new URL(`activity-${lingua}-${nome}.svg`, pasta), atividade(t, tema, dias));
  }
  console.log(fecharConta(codigo.bytes), `${dias.total} contribuições`);
}
