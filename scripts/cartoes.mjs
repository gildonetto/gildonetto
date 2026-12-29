// Desenha os cartões do README em SVG, com os dados públicos do GitHub.
// Uso: node scripts/cartoes.mjs   (não precisa instalar nada)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const USUARIO = "gildonetto";
const FORA = new Set([USUARIO]); // o repositório do perfil não conta: seria este script se contando
const LINHAS = 8; // linhas da nota; a última junta o que sobrou
const SEMANAS = 13;

const TEMAS = {
  light: { texto: "#262272", fraco: "#5f5b9c", linha: "#b9b7d8", sobra: "#d0142c", cores: ["#262272", "#ffd84a", "#ffa9bf", "#9cc6f5", "#8f8ae0", "#ffc9a3", "#a9dcc0", "#cfcde6"] },
  dark: { texto: "#efedff", fraco: "#aaa6dc", linha: "#4a4780", sobra: "#ff6b7d", cores: ["#6a63e8", "#ffec85", "#ffb9cb", "#a9cef7", "#a7a2f0", "#ffcfae", "#b2e2c8", "#d9d7ee"] },
};
const TINTA = "#262272"; // escrita em cima do papel colorido, igual nos dois temas
const CARIMBO = "#d0142c";
const CANARIO = "#ffec85";

const IDIOMAS = {
  en: {
    num: (n, casas = 2) => n.toFixed(casas),
    titulo: ["I build software where the", "numbers have to add up."],
    pedido: ["R$ 100.00 in", "3", "payments"], parcela: (n) => `Payment ${n}`, total: "Total",
    heroi: "I build software where the numbers have to add up. R$ 100.00 in 3 payments: 33.33, 33.33 and 33.34. The last payment takes the missing cent.",
    fonte: (n) => `Code in my ${n} public repositories, by size`, outras: "Other",
    sobra: (soma, falta) => falta > 0 ? `The lines added up to ${soma}. The last one took the missing ${falta.toFixed(2)}.` : `The lines added up to ${soma}. The last one gave back ${(-falta).toFixed(2)}.`,
    certo: "This time the lines added up on their own.",
    atividade: (n) => n === 1 ? "contribution" : "contributions", periodo: "in the last 12 months", semanas: `Last ${SEMANAS} weeks, one slip per contribution`,
    meses: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  },
  pt: {
    num: (n, casas = 2) => n.toFixed(casas).replace(".", ","),
    titulo: ["Faço sistemas em que", "a conta precisa fechar."],
    pedido: ["R$ 100,00 em", "3", "vezes"], parcela: (n) => `${n}ª parcela`, total: "Total",
    heroi: "Faço sistemas em que a conta precisa fechar. R$ 100,00 em 3 vezes: 33,33, 33,33 e 33,34. A última parcela leva o centavo que falta.",
    fonte: (n) => `Código dos meus ${n} repositórios públicos, por tamanho`, outras: "Outras",
    sobra: (soma, falta) => falta > 0 ? `As linhas somaram ${soma}. A última levou o ${falta.toFixed(2).replace(".", ",")} que faltava.` : `As linhas somaram ${soma}. A última devolveu ${(-falta).toFixed(2).replace(".", ",")}.`,
    certo: "Desta vez as linhas fecharam sozinhas.",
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
function abertura(t, tema) {
  const L = 1280, vao = 14, lf = (L - vao * 2) / 3, af = 244;
  const corpoTitulo = Math.min(...t.titulo.map((l) => (L - 4) / medir(l, "titulo", 1)));
  let c = t.titulo.map((l, i) => escrever(l, 0, corpoTitulo * (0.76 + i * 0.95), corpoTitulo, "titulo", tema.texto)).join("");

  // R$ 100,00 em [3] vezes
  const base = Math.round(corpoTitulo * 1.95) + 88, topo = base + 34, tam = 46;
  let x = medir(t.pedido[0], "forte", tam) + 14;
  c += escrever(t.pedido[0], 0, base, tam, "forte", tema.texto);
  c += `<rect x="${r1(x)}" y="${base - 45}" width="56" height="58" fill="${CANARIO}"/>` + escrever(t.pedido[1], x + 28, base, tam, "forte", TINTA, { lado: "meio" });
  c += escrever(t.pedido[2], x + 70, base, tam, "forte", tema.texto);

  // o total sobe a cada parcela, e só fecha com o centavo
  const totais = [33.33, 66.66, 99.99, 100].map((n) => t.num(n)), passo = 70;
  const larguraTotal = medir("100.00", "forte", tam, true);
  c += escrever(t.total, L - larguraTotal - 18, base, tam, "forte", tema.fraco, { lado: "fim" });
  c += `<clipPath id="jt"><rect x="${r1(L - larguraTotal - 10)}" y="${base - 46}" width="${r1(larguraTotal + 14)}" height="60"/></clipPath>`;
  c += `<g clip-path="url(#jt)"><g transform="translate(0 ${-passo * 3})"><g class="total">${totais.map((n, i) => escrever(n, L, base + i * passo, tam, "forte", tema.texto, { lado: "fim", tabular: true })).join("")}</g></g></g>`;

  const numero = t.num(33.33), tn = Math.min(190, (lf - 56) / medir(numero, "numero", 1, true));
  const casa = medir("0", "numero", tn, true), bn = topo + af - 36;
  for (let i = 0; i < 3; i++) {
    const xf = i * (lf + vao), ultima = i === 2, xn = xf + (lf - medir(numero, "numero", tn, true)) / 2;
    let f = folha(xf, topo, lf, af, CANARIO, 8) + escrever(t.parcela(i + 1), xf + 28, topo + 46, 36, "forte", TINTA);
    f += escrever(ultima ? numero.slice(0, -1) : numero, xn, bn, tn, "numero", TINTA, { tabular: true });
    if (ultima) {
      const xc = xn + medir(numero.slice(0, -1), "numero", tn, true);
      f += `<clipPath id="jc"><rect x="${r1(xc - 4)}" y="${topo + 56}" width="${r1(casa + 8)}" height="${af - 56}"/></clipPath>`;
      f += `<g clip-path="url(#jc)"><g class="cai4">${escrever("4", xc, bn, tn, "numero", CARIMBO, { tabular: true })}</g><g opacity="0" class="cai3">${escrever("3", xc, bn, tn, "numero", TINTA, { tabular: true })}</g></g>`;
    }
    c += `<g class="f f${i}">${f}</g>`;
  }

  const css = `.f{animation:12s infinite both}.f0{animation-name:f0}.f1{animation-name:f1}.f2{animation-name:f2}` +
    [2, 10, 18].map((p, i) => `@keyframes f${i}{0%,${p}%{transform:translateY(${af + 20}px);animation-timing-function:cubic-bezier(.2,.9,.3,1)}${p + 6}%,95%{transform:none;animation-timing-function:ease-in}100%{transform:translateY(${af + 20}px)}}`).join("") +
    `.total{animation:t 12s infinite both cubic-bezier(.3,.8,.3,1)}@keyframes t{0%,6%{transform:translateY(${passo * 4}px)}9%,14%{transform:translateY(${passo * 3}px)}17%,22%{transform:translateY(${passo * 2}px)}25%,40%{transform:translateY(${passo}px)}43%,95%{transform:none}100%{transform:translateY(${-passo}px)}}` +
    `.cai4{animation:c4 12s infinite both}@keyframes c4{0%,38%{transform:translateY(${-af}px);animation-timing-function:cubic-bezier(.5,0,.9,.6)}42%{transform:none;animation-timing-function:ease-out}43.5%{transform:translateY(-9px);animation-timing-function:ease-in}45%,100%{transform:none}}` +
    `.cai3{animation:c3 12s infinite both}@keyframes c3{0%,40%{opacity:1;transform:none;animation-timing-function:ease-in}43%{opacity:1;transform:translateY(${af}px)}43.1%,100%{opacity:0;transform:translateY(${af}px)}}`;
  return svg(L, topo + af + 2, t.heroi, c, css);
}

// ---------- linguagens ----------
/** Junta as menores em "outras" e arredonda cada linha. O que faltar para 100 vai para a última. */
export function fecharConta(bytes, linhas = LINHAS) {
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  const ordem = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
  const itens = ordem.length > linhas ? [...ordem.slice(0, linhas - 1), [null, ordem.slice(linhas - 1).reduce((s, [, b]) => s + b, 0)]] : ordem;
  // em centésimos inteiros, para a soma não depender de número quebrado
  const partes = itens.map(([nome, b]) => ({ nome, c: Math.round((b / total) * 10000) }));
  const soma = partes.reduce((s, p) => s + p.c, 0), falta = 10000 - soma;
  if (falta) {
    const quem = partes.at(-1).c + falta > 0 ? partes.at(-1) : partes[0];
    quem.c += falta;
    quem.sobra = true;
  }
  return { partes, soma, falta };
}

function linguagens(t, tema, { bytes, repos }) {
  const L = 1280, vao = 6, { partes, soma, falta } = fecharConta(bytes);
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
    if (p.sobra) {
      const corte = valor.slice(0, -1);
      c += escrever(corte, inicioValor, yl, 40, "forte", tema.texto, { tabular: true }) + escrever(valor.at(-1), xc + lc, yl, 40, "forte", tema.sobra, { lado: "fim", tabular: true });
    } else c += escrever(valor, xc + lc, yl, 40, "forte", tema.texto, { lado: "fim", tabular: true });
  });
  const yt = y0 + (porColuna - 1) * passo + 36;
  c += `<path d="M0 ${yt}H${L}" stroke="${tema.texto}" stroke-width="3"/>`;
  c += escrever(t.total, 0, yt + 56, 44, "forte", tema.texto) + escrever(`${t.num(100)}%`, L, yt + 56, 44, "forte", tema.texto, { lado: "fim", tabular: true });
  const recado = falta ? t.sobra(t.num(soma / 100), falta / 100) : t.certo;
  c += escrever(recado, 0, yt + 112, 34, "texto", falta ? tema.sobra : tema.fraco);

  const lista = partes.map((p) => `${p.nome ?? t.outras} ${t.num(p.c / 100)}%`).join(", ");
  return svg(L, yt + 126, `${t.fonte(repos)}: ${lista}.`, c, `.p{animation:p .7s cubic-bezier(.2,.9,.3,1) both}@keyframes p{from{transform:translateY(24px);opacity:0}}`);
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
