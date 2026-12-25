/* Cena 3D do Conta Aí (Three.js 0.188).
   Uma cena só, fixa atrás do texto. Cada <section data-estacao> tem uma pose em POSES
   (computador e celular em pé); a rolagem interpola entre a pose da seção atual e a da próxima.
   Tudo é gerado em código: não há modelo 3D para baixar, só as telas do app em img/. */
import * as THREE from 'three';

const raiz = document.documentElement;
const tela = document.getElementById('cena');
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = 90; // moedas
const OURO = [1, 0.64, 0.17]; // ouro da marca, em cor linear
let luz = null; // reflexos do estúdio, para os materiais que pedem intensidade própria
const ouro = () => new THREE.Color().setRGB(...OURO);

const limite = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mistura = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * (3 - 2 * t);
const amortece = (l, dt) => (parado ? 1 : 1 - Math.exp(-l * dt));
/* sorteio fixo: a cena é igual em toda visita */
const sorte = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

iniciar().catch((e) => { console.error('Cena 3D indisponível:', e); raiz.classList.add('sem-3d'); });

async function iniciar() {
  const gl = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.setClearColor(0, 0);
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); raiz.classList.add('sem-3d'); });

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.z = 14;
  cena.environment = luz = estudio(gl);
  cena.environmentIntensity = 1.0;

  const sol = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sol.position.set(-5, 9, 9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 32 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.shadow.radius = 5;
  cena.add(sol);

  await Promise.all([
    document.fonts.load('800 100px Bricolage', 'R$ 9,90'),
    document.fonts.load('700 24px Manrope', '13:32'),
  ]).catch(() => {});

  /* ---------- telas do app ---------- */
  const nomes = ['aba-inicio', 'voz', 'aba-contas', 'divisao', 'comparativo', 'aba-transacoes'];
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const telas = await Promise.all(nomes.map((n) => telaDoApp(`img/app-${n}.webp`, aniso)));

  /* ---------- objetos ---------- */
  const fone = celular(telas[0]);
  const fone2 = celular(telas[5]);
  cena.add(fone.grupo, fone2.grupo);

  const bloco = acrilico();
  fone.grupo.add(bloco);

  const balao = balaoDaMarca();
  cena.add(balao.grupo);

  const pecas = moedaGeometrias();
  const moedas = moedasDoMes(pecas);
  cena.add(moedas.grupo);

  const grande = moedaGrande(moedaGeometrias(128));
  cena.add(grande);

  const chao = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: 0x05031f, opacity: 0.5 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  const mesa = new THREE.Group();
  mesa.add(chao);
  cena.add(mesa);

  const sombras = [sombraMacia(), sombraMacia()];
  cena.add(...sombras);

  /* ---------- poses ---------- */
  /* fx = fração da meia largura visível; ox = deslocamento a partir dali (balão preso ao celular); giros em radianos; "fora" = longe da tela */
  const FORA = { fx: 0, y: -8, z: 0, rx: 0, ry: 0, rz: 0, s: 0.9 };
  const V = Math.PI * 2;
  const POSES = {
    largo: {
      inicio: { fone: { fx: 0.46, y: -0.05, z: 0, rx: 0.06, ry: -0.42, rz: 0.1, s: 1.12 }, balao: { fx: 0.46, ox: -1.66, y: 2.0, z: 1.3, rx: 0.1, ry: 0.35, rz: -0.1, s: 0.58 }, tela: 0, moedas: 'anel' },
      falar: { fone: { fx: 0.52, y: -0.1, z: 0, rx: 0.03, ry: 0.4, rz: -0.05, s: 1.18 }, balao: { fx: 0.52, ox: -1.8, y: 1.0, z: 1.2, rx: 0.05, ry: 0.3, rz: 0.06, s: 0.72 }, tela: 1, moedas: 'baixo', voz: 1, sombra: 1 },
      contas: { fone: { fx: 0.48, y: 0, z: 0.4, rx: 0.02, ry: -0.36 - V, rz: 0.06, s: 1.2 }, tela: 2, giro: 1, moedas: 'baixo', sombra: 1 },
      dividir: { fone: { fx: 0.3, y: 0.05, z: 0.7, rx: 0.02, ry: 0.3 - V, rz: 0.04, s: 1.08 }, fone2: { fx: 0.68, y: -0.1, z: -0.7, rx: 0.02, ry: -0.42, rz: -0.05, s: 1.08 }, tela: 3, moedas: 'cima', sombra: 1 },
      comparar: { fone: { fx: 0.48, y: 0, z: 0.2, rx: 0.04, ry: 0.36 - 2 * V, rz: -0.07, s: 1.2 }, fone2: { fx: 1.7, y: -0.1, z: -1, rx: 0, ry: -1.4, rz: -0.2, s: 1.08 }, tela: 4, giro: 1, moedas: 'cima', sombra: 1 },
      mes: { mesa: { fx: 0.46, y: -2.7, rx: 0.3, s: 0.9 }, moedas: 'torre' },
      simulador: { mesa: { fx: 0.465, y: -1.95, rx: 0.42, s: 0.97 }, moedas: 'pilhas', rotulos: 1 },
      privacidade: { fone: { fx: 0.48, y: -0.05, z: 0, rx: 0.08, ry: -0.5 - 2 * V, rz: 0, s: 1 }, tela: 0, bloco: 1, moedas: 'baixo', sombra: 1 },
      cara: { grande: { fx: 0.48, y: 0, z: 0, rx: 0.12, ry: -0.38, rz: 0.08, s: 4.6 }, moedas: 'baixo' },
      coroa: { grande: { fx: 0.48, y: 0, z: 0, rx: 0.12, ry: Math.PI - 0.34, rz: -0.06, s: 4.6 }, moedas: 'baixo' },
      perguntas: { grande: { fx: 0.48, y: 8, z: 0, rx: 1.2, ry: V, rz: 0, s: 4.6 }, moedas: 'baixo' },
      fim: { balao: { fx: -0.02, y: 2.2, z: 0, rx: 0.05, ry: -0.3, rz: 0, s: 0.74 }, marca: 1, moedas: 'anelFim' },
    },
    alto: {
      inicio: { fone: { fx: 0.05, y: 1.5, z: 0, rx: 0.05, ry: -0.4, rz: 0.12, s: 0.72 }, balao: { fx: -0.62, y: 2.35, z: 1, rx: 0.1, ry: 0.35, rz: -0.1, s: 0.34 }, tela: 0, moedas: 'anel' },
      falar: { fone: { fx: 0.16, y: 1.5, z: 0, rx: 0.03, ry: 0.38, rz: -0.05, s: 0.72 }, balao: { fx: -0.5, y: 1.55, z: 1, rx: 0.05, ry: 0.3, rz: 0.06, s: 0.44 }, tela: 1, moedas: 'baixo', voz: 1, sombra: 1 },
      contas: { fone: { fx: 0, y: 1.5, z: 0, rx: 0.02, ry: -0.34 - V, rz: 0.05, s: 0.74 }, tela: 2, giro: 1, moedas: 'baixo', sombra: 1 },
      dividir: { fone: { fx: -0.4, y: 1.5, z: 0.5, rx: 0.02, ry: 0.32 - V, rz: 0.04, s: 0.64 }, fone2: { fx: 0.45, y: 1.45, z: -0.4, rx: 0.02, ry: -0.36, rz: -0.05, s: 0.64 }, tela: 3, moedas: 'cima', sombra: 1 },
      comparar: { fone: { fx: 0, y: 1.5, z: 0, rx: 0.04, ry: 0.34 - 2 * V, rz: -0.06, s: 0.74 }, fone2: { fx: 3.4, y: 1.45, z: -1, rx: 0, ry: -1.4, rz: -0.2, s: 0.64 }, tela: 4, giro: 1, moedas: 'cima', sombra: 1 },
      mes: { mesa: { fx: 0, y: 0.05, rx: 0.32, s: 0.56 }, moedas: 'torre' },
      simulador: { mesa: { fx: 0, y: 0.6, rx: 0.5, s: 0.6 }, moedas: 'pilhas', rotulos: 1 },
      privacidade: { fone: { fx: 0, y: 1.45, z: 0, rx: 0.08, ry: -0.5 - 2 * V, rz: 0, s: 0.62 }, tela: 0, bloco: 1, moedas: 'baixo', sombra: 1 },
      cara: { grande: { fx: 0, y: 1.6, z: 0, rx: 0.12, ry: -0.36, rz: 0.08, s: 2.7 }, moedas: 'baixo' },
      coroa: { grande: { fx: 0, y: 1.6, z: 0, rx: 0.12, ry: Math.PI - 0.32, rz: -0.06, s: 2.7 }, moedas: 'baixo' },
      perguntas: { grande: { fx: 0, y: 8, z: 0, rx: 1.2, ry: V, rz: 0, s: 2.7 }, moedas: 'baixo' },
      fim: { balao: { fx: -0.08, y: 2.2, z: 0, rx: 0.05, ry: -0.3, rz: 0, s: 0.54 }, marca: 1, moedas: 'anelFim' },
    },
  };
  const secoes = [...document.querySelectorAll('[data-estacao]')].map((el) => ({ el, nome: el.dataset.estacao, a: 0, b: 0 }));
  const textos = [...document.querySelectorAll('.quadro > .texto')].filter((e) => !e.closest('#fim'));

  /* objeto que não aparece na seção: fica fora, guardando o giro de onde estava para não rodar à toa */
  for (const jogo of Object.values(POSES)) {
    for (const parte of ['fone', 'fone2', 'balao', 'grande', 'mesa']) {
      let ultimo = null;
      const lista = secoes.map((s) => jogo[s.nome]);
      const primeiro = lista.find((p) => p[parte])[parte];
      for (const p of lista) {
        if (p[parte]) { ultimo = p[parte]; continue; }
        const ref = ultimo || primeiro;
        p[parte] = { ...FORA, ...ref, y: parte === 'grande' && !ultimo ? 8 : -8 };
        if (parte === 'balao') Object.assign(p[parte], { y: ref.y, s: 0 });
        if (parte === 'fone2' && !ultimo) Object.assign(p[parte], { fx: 1.8, y: ref.y, ry: -1.6 });
      }
    }
  }

  /* ---------- medidas ---------- */
  let largura = 1, altura = 1, meia = 1, alto = false, jogo = POSES.largo, qualidade = 1, tamanho = '', vazio = false;
  const mvw = matchMedia('(max-width:820px),(max-aspect-ratio:1/1)');
  function medir() {
    largura = tela.clientWidth; altura = tela.clientHeight;
    alto = mvw.matches;
    jogo = alto ? POSES.alto : POSES.largo;
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();
    meia = Math.tan(THREE.MathUtils.degToRad(15)) * camera.position.z * camera.aspect;
    const tam = [largura, altura, qualidade, devicePixelRatio].join();
    if (tam !== tamanho) { tamanho = tam; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * qualidade); gl.setSize(largura, altura, false); vazio = false; }
    const vh = innerHeight;
    for (const s of secoes) {
      const r = s.el.getBoundingClientRect(), topo = r.top + scrollY, meio = topo + r.height / 2 - vh / 2;
      s.a = r.height > vh * 1.2 ? topo : meio;
      s.b = r.height > vh * 1.2 ? topo + r.height - vh : meio;
    }
    secoes[0].a = 0;
  }
  medir();
  addEventListener('resize', medir);
  new ResizeObserver(medir).observe(document.body);

  /* ---------- mouse: a cena acompanha, e o celular pode ser girado ---------- */
  const mira = { x: 0, y: 0 }, olho = { x: 0, y: 0 }, giro = { x: 0, y: 0, ativo: false, px: 0, py: 0 };
  const raio = new THREE.Raycaster(), ponto = new THREE.Vector2();
  const noCelular = (e) => {
    if (e.target.closest('a,button,input,label,summary,h1,h2,p,li,dl')) return false;
    ponto.set((e.clientX / largura) * 2 - 1, 1 - (e.clientY / altura) * 2);
    raio.setFromCamera(ponto, camera);
    return raio.intersectObjects([fone.corpo, fone2.corpo, grande.userData.alvo], false).length > 0;
  };
  if (!parado && matchMedia('(pointer:fine)').matches) {
    addEventListener('pointermove', (e) => {
      mira.x = (e.clientX / largura) * 2 - 1; mira.y = (e.clientY / altura) * 2 - 1;
      if (giro.ativo) {
        giro.y += (e.clientX - giro.px) * 0.009; giro.x += (e.clientY - giro.py) * 0.005;
        giro.px = e.clientX; giro.py = e.clientY;
      } else document.body.style.cursor = noCelular(e) ? 'grab' : '';
    }, { passive: true });
    addEventListener('pointerdown', (e) => {
      if (e.button || !noCelular(e)) return;
      e.preventDefault(); getSelection()?.removeAllRanges();
      Object.assign(giro, { ativo: true, px: e.clientX, py: e.clientY });
      document.body.style.cursor = 'grabbing'; document.body.style.userSelect = 'none';
    });
    const solta = () => { giro.ativo = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; };
    addEventListener('pointerup', solta); addEventListener('blur', solta);
  }

  /* ---------- moedas: onde cada uma fica em cada arranjo ---------- */
  const CORES = { gastei: [1, 0.42, 0.33], contas: [0.8, 0.83, 0.98], guardar: [0.2, 0.62, 1], livre: OURO };
  const PILHAS = ['gastei', 'contas', 'guardar', 'livre'], ESPESSURA = 0.068, TETO = 36;
  const eul = new THREE.Euler(), qTmp = new THREE.Quaternion(), vTmp = new THREE.Vector3();
  let divisao = null, divisaoDe = null;
  function dividir() {
    const mes = window.contaAi.mes;
    if (mes === divisaoDe) return divisao;
    divisaoDe = mes;
    const total = PILHAS.reduce((s, k) => s + mes[k], 0) || 1;
    const partes = PILHAS.map((k) => (mes[k] / total) * N), n = partes.map(Math.floor);
    let resto = N - n.reduce((a, b) => a + b, 0);
    partes.map((p, i) => [p - n[i], i]).sort((a, b) => b[0] - a[0]).slice(0, resto).forEach(([, i]) => n[i]++);
    const lugar = [];
    n.forEach((q, p) => { for (let k = 0; k < q; k++) lugar.push({ p, k, q }); });
    return (divisao = { n, lugar });
  }
  function arranjo(nome, i, t, m, sai) {
    const a = sorte(i, 1), b = sorte(i, 2), c = sorte(i, 3);
    sai.cor = OURO;
    if (nome === 'anel' || nome === 'anelFim') {
      const fim = nome === 'anelFim', base = fim ? m.balao : m.fone;
      const e = alto ? (fim ? 0.42 : 0.6) : 1, R = (fim ? 4.4 : 3.0) * e + (a - 0.5) * 0.75 * e;
      const g = (i / N) * V + (fim ? -1 : 1) * t * 0.1 + (b - 0.5) * 0.1;
      vTmp.set(Math.cos(g) * R, (c - 0.5) * 0.4 * e, Math.sin(g) * R).applyEuler(eul.set(0.36, 0, fim ? 0.08 : -0.36));
      sai.p.set(base.x + vTmp.x, base.y + vTmp.y - (fim ? 0.4 * e : 0), base.z + vTmp.z);
      sai.q.setFromEuler(eul.set(a * V + t * (0.25 + b * 0.4), b * V + t * 0.3, c * V));
      sai.s = (0.34 + c * 0.5) * e;
    } else if (nome === 'torre' || nome === 'pilhas') {
      if (nome === 'torre') vTmp.set(Math.sin(i * 0.35) * 0.05 + (a - 0.5) * 0.05, (i + 0.5) * ESPESSURA, (b - 0.5) * 0.06);
      else {
        const { p, k } = dividir().lugar[i], col = Math.floor(k / TETO);
        vTmp.set((p - 1.5) * 1.32 + (a - 0.5) * 0.05, ((k % TETO) + 0.5) * ESPESSURA, 0.35 - col * 1.08 + (b - 0.5) * 0.05);
        sai.cor = CORES[PILHAS[p]];
      }
      sai.p.copy(vTmp).multiplyScalar(m.mesa.s).applyQuaternion(mesa.quaternion).add(mesa.position);
      sai.q.setFromEuler(eul.set(-Math.PI / 2, 0, c * V)).premultiply(mesa.quaternion);
      sai.s = m.mesa.s;
    } else {
      const cima = nome === 'cima';
      sai.p.set((alto ? 0 : 0.46 * meia) + (a - 0.5) * (alto ? 2 : 5), cima ? 6 + b * 4 : -6 - b * 3, (c - 0.5) * 2);
      sai.q.setFromEuler(eul.set(a * 9, b * 9, c * 9));
      sai.s = cima ? 0.4 : 0;
    }
    return sai;
  }

  /* ---------- quadro a quadro ---------- */
  const est = Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -8, 0), q: new THREE.Quaternion(), s: 0, cor: [...OURO] }));
  const A = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, cor: OURO }, B = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, cor: OURO };
  const mat = new THREE.Matrix4(), corTmp = new THREE.Color(), sTmp = new THREE.Vector3();
  const rotulos = document.getElementById('rotulos'), rotulo = PILHAS.map((k) => rotulos.querySelector(`[data-pilha=${k}]`));
  let y = scrollY, tempo = 0, entrada = parado ? 1 : 0, antes = 0, primeira = true, recortado = false;
  let soma = 0, quadros = 0;

  const pose = (a, b, t, parte) => {
    const o = {}, p = a[parte], q = b[parte];
    for (const k of ['fx', 'ox', 'y', 'z', 'rx', 'ry', 'rz', 's']) o[k] = mistura(p[k] ?? 0, q[k] ?? 0, t);
    o.x = o.fx * meia + o.ox;
    return o;
  };
  const aplicar = (obj, o) => { obj.position.set(o.x, o.y, o.z); obj.rotation.set(o.rx, o.ry, o.rz); obj.scale.setScalar(Math.max(o.s, 0.0001)); };

  function quadro(agora) {
    requestAnimationFrame(quadro);
    const bruto = (agora - antes) / 1000 || 0.016, dt = Math.min(0.05, bruto), segue = Math.min(0.5, bruto); // segue: em aparelho lento a cena não fica atrás da rolagem
    antes = agora;
    if (document.hidden) return;
    /* aparelho lento: baixa a resolução aos poucos. Vem antes do desenho porque mudar o tamanho limpa a tela;
       intervalo longo demais é aba em segundo plano, não lentidão */
    if (bruto < 0.2 && entrada === 1) {
      soma += bruto; quadros++;
      if (quadros === 60) {
        if (soma / 60 > 0.024 && qualidade > 0.55) { qualidade *= 0.85; medir(); }
        soma = quadros = 0;
      }
    }
    if (!parado) { tempo += dt; entrada = Math.min(1, entrada + dt / 1.7); }
    y = primeira ? scrollY : y + (scrollY - y) * amortece(9, segue);

    /* entre quais seções estamos */
    let i = 0;
    while (i < secoes.length - 1 && y >= secoes[i + 1].a) i++;
    const S = secoes[i], P = secoes[Math.min(i + 1, secoes.length - 1)];
    let t = P === S ? 0 : limite((y - S.b) / Math.max(1, P.a - S.b));
    t = parado ? (t > 0.5 ? 1 : 0) : suave(limite((t - 0.1) / 0.8));
    const a = jogo[S.nome], b = jogo[P.nome];
    const n = (k) => mistura(a[k] || 0, b[k] || 0, t);

    olho.x += (mira.x - olho.x) * amortece(3.5, dt); olho.y += (mira.y - olho.y) * amortece(3.5, dt);
    if (!giro.ativo) { const v = 1 - amortece(2.6, dt); giro.x *= v; giro.y *= v; }
    giro.x = limite(giro.x, -0.7, 0.7);

    const m = { fone: pose(a, b, t, 'fone'), fone2: pose(a, b, t, 'fone2'), balao: pose(a, b, t, 'balao'), grande: pose(a, b, t, 'grande'), mesa: pose(a, b, t, 'mesa') };
    const bal = parado ? 0 : Math.sin(tempo * 0.9), bal2 = parado ? 0 : Math.sin(tempo * 0.7 + 1.3);

    /* chegada: o celular sobe girando, uma vez só */
    const e = 1 - Math.pow(1 - entrada, 4);
    if (e < 1) { m.fone.y -= (1 - e) * 5; m.fone.ry -= (1 - e) * 2.6; m.balao.s *= limite((entrada - 0.45) / 0.4); }

    for (const [o, ob, f] of [[m.fone, fone.grupo, 1], [m.fone2, fone2.grupo, -1]]) {
      o.y += bal * 0.06 * f; o.rx += olho.y * 0.07 + giro.x; o.ry += olho.x * 0.14 + giro.y + bal2 * 0.03;
      aplicar(ob, o);
      ob.visible = Math.abs(o.y) < 7 && Math.abs(o.x) < meia + 2.5;
    }
    /* a tela troca por deslize; na volta completa, troca quando o celular está de costas */
    fone.troca(telas[a.tela ?? b.tela ?? 0], telas[b.tela ?? a.tela ?? 0], b.giro ? +(t > 0.5) : t);

    m.balao.y += bal2 * 0.08; m.balao.ry += olho.x * 0.2 + bal * 0.06; m.balao.rx += olho.y * 0.12;
    aplicar(balao.grupo, m.balao);
    balao.grupo.visible = m.balao.s > 0.01;
    balao.anima(tempo, n('voz'), n('marca'));

    m.grande.ry += olho.x * 0.22 + giro.y + bal2 * 0.07; m.grande.rx += olho.y * 0.12 + giro.x + bal * 0.04;
    aplicar(grande, m.grande);
    grande.visible = Math.abs(m.grande.y) < 7;

    const bl = suave(n('bloco'));
    bloco.visible = bl > 0.01;
    bloco.scale.setScalar(mistura(1.5, 1, bl));
    bloco.material.uniforms.forca.value = bl;

    aplicar(mesa, { ...m.mesa, ry: olho.x * 0.05, rz: 0, z: 0 });
    mesa.updateMatrixWorld();
    mesa.visible = m.mesa.y > -6;
    const naMesa = (p) => (p.moedas === 'torre' || p.moedas === 'pilhas' ? 1 : 0);
    chao.material.opacity = 0.5 * mistura(naMesa(a), naMesa(b), t);

    const so = n('sombra');
    [[m.fone, sombras[0]], [m.fone2, sombras[1]]].forEach(([o, s]) => {
      s.visible = so > 0.01 && Math.abs(o.x) < meia + 2;
      s.position.set(o.x, o.y - 2.75 * o.s, o.z - 0.4);
      s.scale.set(2.9 * o.s, 0.42 * o.s, 1);
      s.material.opacity = so * 0.42 * limite(1 - Math.abs(o.y - (alto ? 1.5 : 0)) / 3);
    });

    /* moedas: cada uma persegue o seu lugar, com um pequeno atraso entre elas */
    m.fone.ry = 0;
    let algumaMoeda = false;
    for (let k = 0; k < N; k++) {
      const u = suave(limite(t * 1.5 - (k / N) * 0.5));
      arranjo(a.moedas, k, tempo, m, A);
      if (u > 0 && a.moedas !== b.moedas) {
        arranjo(b.moedas, k, tempo, m, B);
        A.p.lerp(B.p, u); A.q.slerp(B.q, u); A.s = mistura(A.s, B.s, u);
        if (u > 0.5) A.cor = B.cor;
        if (a.moedas === 'torre') A.p.y += Math.sin(u * Math.PI) * 0.9;
      }
      const o = est[k], v = primeira ? 1 : amortece(a.moedas.startsWith('anel') && t === 0 ? 5 : 9 + sorte(k, 5) * 7, segue);
      o.p.lerp(A.p, v); o.q.slerp(A.q, v); o.s += (A.s * (e < 1 ? limite(entrada * 2.4 - (k / N) * 1.2) : 1) - o.s) * v;
      for (let c = 0; c < 3; c++) o.cor[c] += (A.cor[c] - o.cor[c]) * v;
      if (o.s > 0.01) algumaMoeda = true;
      moedas.poe(k, mat.compose(o.p, o.q, sTmp.setScalar(Math.max(o.s, 0.0001))), corTmp.setRGB(...o.cor));
    }
    moedas.pronto();
    moedas.grupo.visible = algumaMoeda;

    /* rótulos das pilhas, em HTML para ficarem nítidos */
    const ver = n('rotulos') > 0.93;
    rotulos.classList.toggle('ver', ver);
    if (ver) {
      const { n: q } = dividir();
      PILHAS.forEach((_, p) => {
        const col = q[p] > TETO;
        vTmp.set((p - 1.5) * 1.32, Math.min(q[p], TETO) * ESPESSURA + 0.16, col ? -0.75 : 0).multiplyScalar(m.mesa.s).applyQuaternion(mesa.quaternion).add(mesa.position).project(camera);
        rotulo[p].style.transform = `translate(${((vTmp.x + 1) / 2) * largura}px,${((1 - vTmp.y) / 2) * altura}px) translate(-50%,-100%)`;
      });
    }

    /* celular em pé: o texto desliza por baixo do 3D (o recorte também tira o toque da parte escondida) */
    if (alto) for (const el of textos) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > altura) continue;
      const corte = innerHeight * 0.47 - r.top, ativo = corte > -40;
      el.style.webkitMaskImage = el.style.maskImage = ativo ? `linear-gradient(transparent ${corte}px,#000 ${corte + 40}px)` : '';
      el.style.clipPath = ativo ? `inset(${Math.max(0, corte)}px -20px -20px)` : '';
    } else if (recortado) textos.forEach((el) => { el.style.maskImage = el.style.webkitMaskImage = el.style.clipPath = ''; });
    recortado = alto;

    primeira = false;
    const nada = !fone.grupo.visible && !fone2.grupo.visible && !balao.grupo.visible && !grande.visible && !algumaMoeda;
    if (nada && vazio) return;
    vazio = nada;
    gl.render(cena, camera);
  }

  if (location.search === '?medir') window.contaAi.medir = () => { const c = gl.getContext(), p = new Uint8Array(4), t = performance.now(); for (let k = 0; k < 20; k++) { gl.render(cena, camera); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, p); } return { ms: (performance.now() - t) / 20, chamadas: gl.info.render.calls, triangulos: gl.info.render.triangles }; };
  gl.compile(cena, camera);
  raiz.classList.remove('sem-3d');
  raiz.classList.add('pronta');
  requestAnimationFrame((t0) => { antes = t0; quadro(t0); });
}

/* ==================== peças ==================== */

/* luz de estúdio: painéis claros que viram reflexos no metal e no vidro */
function estudio(gl) {
  const s = new THREE.Scene();
  /* sala clara em cima e quente embaixo: é o que dá cor de ouro (e não de bronze) às moedas */
  const esfera = new THREE.SphereGeometry(14, 32, 24), cores = [], pe = new THREE.Color(0x4d3b4c), teto = new THREE.Color(0xd3cae0), c = new THREE.Color();
  for (let i = 0; i < esfera.attributes.position.count; i++) {
    c.lerpColors(pe, teto, suave(limite(esfera.attributes.position.getY(i) / 28 + 0.5)));
    cores.push(c.r, c.g, c.b);
  }
  esfera.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  const sala = new THREE.Mesh(esfera, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  s.add(sala);
  const painel = (w, h, cor, forca, x, y, z) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p);
  };
  painel(9, 5, 0xffffff, 7, 0, 9, 3);
  painel(2.4, 12, 0xffffff, 6, -9, 1, 4);
  painel(1.4, 12, 0xcfd2ff, 6, 9, 0, 2);
  painel(5, 3, 0xffe2b0, 3.5, 5, 5, 8.5);
  painel(8, 1, 0xffffff, 3, 0, -2, 9.5);
  painel(10, 4, 0x8a80ff, 0.9, 0, -9, 0);
  const pm = new THREE.PMREMGenerator(gl), alvo = pm.fromScene(s, 0.03);
  pm.dispose();
  return alvo.texture;
}

function retangulo(w, h, r) {
  const f = new THREE.Shape(), x = -w / 2, y = -h / 2;
  f.moveTo(x + r, y); f.lineTo(x + w - r, y); f.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  f.lineTo(x + w, y + h - r); f.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  f.lineTo(x + r, y + h); f.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  f.lineTo(x, y + r); f.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return f;
}
function extrusao(forma, prof, chanfro, seg = 5, curva = 20, folga = -chanfro) {
  const g = new THREE.ExtrudeGeometry(forma, { depth: prof - chanfro * 2, bevelEnabled: true, bevelSize: chanfro, bevelThickness: chanfro, bevelOffset: folga, bevelSegments: seg, curveSegments: curva });
  g.translate(0, 0, -(prof - chanfro * 2) / 2);
  return g;
}

/* captura do app + barra de status desenhada (as capturas vêm sem ela) */
async function telaDoApp(url, aniso) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 540; c.height = 1144;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, 540, 1076, 0, 64, 540, 1080); // as últimas linhas da captura têm sobra da barra do sistema
  const [r, g, b] = x.getImageData(270, 66, 1, 1).data;
  x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 540, 65);
  x.fillStyle = '#fff'; x.font = '700 23px Manrope, sans-serif'; x.textBaseline = 'middle';
  x.fillText('13:32', 40, 38);
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.roundRect(456, 28, 34, 18, 5); x.stroke();
  x.beginPath(); x.roundRect(459.5, 31.5, 22, 11, 2.5); x.fill(); x.fillRect(492, 33, 3, 8);
  [6, 10, 14, 18].forEach((h, i) => x.fillRect(420 + i * 7, 46 - h, 4.5, h));
  x.fillStyle = '#000'; x.beginPath(); x.arc(270, 36, 12, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  return t;
}

function celular(primeira) {
  const L = 2.2, H = 4.53, P = 0.24, grupo = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x8d8bb0, metalness: 1, roughness: 0.24 });
  const costas = new THREE.MeshPhysicalMaterial({ color: 0x2d2790, metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 });
  const preto = new THREE.MeshPhysicalMaterial({ color: 0x030308, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
  const corpo = new THREE.Mesh(extrusao(retangulo(L, H, 0.34), P, 0.05), [costas, metal]);
  corpo.castShadow = corpo.receiveShadow = true;
  grupo.add(corpo);

  const placa = new THREE.Mesh(new THREE.ShapeGeometry(retangulo(L - 0.07, H - 0.07, 0.31), 20), preto);
  placa.position.z = P / 2 + 0.002;
  grupo.add(placa);

  /* tela: duas imagens e um deslize de baixo para cima entre elas */
  const lt = L - 0.13, ht = lt * (1144 / 540), g = new THREE.ShapeGeometry(retangulo(lt, ht, 0.27), 20);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / lt + 0.5, pos.getY(i) / ht + 0.5);
  const uniforms = { a: { value: primeira }, b: { value: primeira }, t: { value: 0 } };
  const visor = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D a,b; uniform float t; varying vec2 u;
      void main(){
        vec4 ca=texture2D(a,vec2(u.x,u.y-t*.35)), cb=texture2D(b,vec2(u.x,min(u.y+1.-t,1.)));
        float nova=step(u.y,t); ca.rgb*=1.-t*.6;
        gl_FragColor=vec4(mix(ca.rgb,cb.rgb,nova),1.);
        #include <colorspace_fragment>
      }`,
  }));
  visor.position.z = P / 2 + 0.005;
  grupo.add(visor);

  /* vidro: só o reflexo, somado por cima da tela */
  const vidro = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0, roughness: 0.09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMap: luz, envMapIntensity: 0.3, specularIntensity: 0.7 }));
  vidro.position.z = P / 2 + 0.008;
  grupo.add(vidro);

  /* botões */
  for (const [h, y] of [[0.62, 0.75], [0.36, 0.1]]) {
    const b = new THREE.Mesh(extrusao(retangulo(0.05, h, 0.024), 0.09, 0.012, 3, 6), metal);
    b.position.set(L / 2 + 0.008, y, 0); grupo.add(b);
  }
  /* costas: câmeras e a marca */
  const ilha = new THREE.Mesh(extrusao(retangulo(0.62, 1.5, 0.3), 0.07, 0.025), costas);
  ilha.position.set(0.58, 1.3, -P / 2 - 0.02); ilha.castShadow = true; grupo.add(ilha);
  for (const dy of [0.42, 0, -0.42]) {
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.195, 0.07, 40).rotateX(Math.PI / 2), metal);
    aro.position.set(0.58, 1.3 + dy, -P / 2 - 0.07);
    const lente = new THREE.Mesh(new THREE.CircleGeometry(0.15, 40).rotateY(Math.PI), preto);
    lente.position.set(0.58, 1.3 + dy, -P / 2 - 0.107);
    grupo.add(aro, lente);
  }
  const marca = new THREE.Mesh(extrusao(formaBalao(), 0.05, 0.012, 3, 14), new THREE.MeshStandardMaterial({ color: 0xffc14a, metalness: 1, roughness: 0.25 }));
  marca.scale.set(-0.26, 0.26, 0.3); marca.material.side = THREE.DoubleSide;
  marca.position.set(0, -0.15, -P / 2 - 0.004);
  grupo.add(marca);

  return { grupo, corpo, troca(a, b, t) { uniforms.a.value = a; uniforms.b.value = b; uniforms.t.value = t; } };
}

/* o balão do ícone do app (medidas tiradas do ícone de 512 px) */
function formaBalao(c = 0) {
  /* c: quanto o chanfro vai crescer para fora depois (assim o bico não se cruza com ele mesmo) */
  const f = new THREE.Shape(), w = 1.12 - c, h = 0.79 - c, r = 0.48 - c;
  f.moveTo(-0.24 - c, -h);
  f.lineTo(w - r, -h); f.absarc(w - r, -h + r, r, -Math.PI / 2, 0);
  f.lineTo(w, h - r); f.absarc(w - r, h - r, r, 0, Math.PI / 2);
  f.lineTo(-w + r, h); f.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI);
  f.lineTo(-w, -h + r); f.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.45);
  f.lineTo(-0.86, -1.3 + c); f.lineTo(-0.8, -1.32 + c);
  f.lineTo(-0.24 - c, -h);
  return f;
}
function balaoDaMarca() {
  const grupo = new THREE.Group();
  const branco = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMap: luz, envMapIntensity: 0.95 });
  const corpo = new THREE.Mesh(extrusao(formaBalao(0.15), 0.6, 0.15, 10, 28, 0), branco);
  corpo.castShadow = corpo.receiveShadow = true;
  grupo.add(corpo);
  const azul = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const pontos = [-2, -1, 0, 1, 2].map((i) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.165, 32, 20), azul);
    p.position.set(i * 0.47, 0, 0.32); p.scale.z = 0.6;
    grupo.add(p); return p;
  });
  const pecas = moedaGeometrias(80), metal = moedaMateriais('$', 512);
  const moeda = new THREE.Group();
  [pecas.faces, pecas.aro, pecas.borda].forEach((g, i) => { const m = new THREE.Mesh(g, metal[i]); m.castShadow = m.receiveShadow = true; moeda.add(m); });
  const bico = new THREE.Shape();
  bico.moveTo(0.1, -0.44); bico.lineTo(0.41, -0.24); bico.lineTo(0.56, -0.6); bico.lineTo(0.1, -0.44);
  const b = new THREE.Mesh(extrusao(bico, 0.05, 0.012, 2, 4), metal[1]);
  moeda.add(b);
  grupo.add(moeda);
  return {
    grupo,
    anima(t, voz, marca) {
      /* parado: três pontos, como no ícone; falando: cinco barras de voz */
      pontos.forEach((p, i) => {
        const fora = i === 0 || i === 4, k = i - 2;
        const onda = 0.7 + Math.abs(Math.sin(t * 5.2 + i * 1.7)) * 2.1 * (1 - Math.abs(k) * 0.16);
        p.position.x = k * mistura(0.47, 0.31, voz);
        p.scale.set(mistura(fora ? 0.001 : 1, 0.6, voz), mistura(fora ? 0.001 : 1, onda, voz), 0.6);
        p.visible = !fora || voz > 0.02;
      });
      const e = suave(limite(marca));
      moeda.visible = e > 0.01;
      moeda.scale.setScalar(Math.max(0.001, 1.75 * e));
      moeda.position.set(0.98, -0.98, 0.62);
      moeda.rotation.set(0, (1 - e) * 5, 0);
    },
  };
}

/* ---------- moeda: faces, aro e serrilha; eixo em z ---------- */
function moedaGeometrias(seg = 40) {
  const R = 0.5, h = 0.034;
  const frente = new THREE.CircleGeometry(R * 0.89, seg).translate(0, 0, h - 0.008).toNonIndexed();
  const tras = new THREE.CircleGeometry(R * 0.89, seg).rotateY(Math.PI).translate(0, 0, -h + 0.008).toNonIndexed();
  const perfil = (s) => {
    const p = (seg > 50 ? [[0.875, h - 0.009], [0.89, h - 0.002], [0.91, h], [0.96, h], [0.985, h - 0.003], [1, h - 0.01]] : [[0.88, h - 0.009], [0.9, h], [0.965, h], [1, h - 0.01]]).map(([r, z]) => new THREE.Vector2(r * R, z));
    const g = new THREE.LatheGeometry(p, seg).rotateX(Math.PI / 2);
    if (s < 0) g.rotateY(Math.PI);
    return g.toNonIndexed();
  };
  const borda = new THREE.CylinderGeometry(R, R, (h - 0.01) * 2, seg, 1, true).rotateX(Math.PI / 2);
  return { faces: junta(frente, tras), aro: junta(perfil(1), perfil(-1)), borda };
}
function junta(a, b) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const x = a.attributes[k], z = b.attributes[k], v = new Float32Array(x.array.length + z.array.length);
    v.set(x.array); v.set(z.array, x.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(v, x.itemSize));
  }
  return g;
}

/* cunhagem: o desenho vira relevo (mapa de normais) e brilho (campo polido, relevo fosco) */
function cunho(desenho, n) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, n, n);
  x.fillStyle = x.strokeStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  desenho(x, n);
  const liso = x.getImageData(0, 0, n, n).data;
  x.globalCompositeOperation = 'copy'; x.filter = `blur(${n / 300}px)`; x.drawImage(c, 0, 0);
  const d = x.getImageData(0, 0, n, n).data, h = (i, j) => d[(Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))) * 4] / 255;
  const nor = new Uint8ClampedArray(n * n * 4), rug = new Uint8ClampedArray(n * n * 4), f = n / 190;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4;
    let a = -(h(i + 1, j) - h(i - 1, j)) * f, b = (h(i, j + 1) - h(i, j - 1)) * f;
    const l = 1 / Math.hypot(a, b, 1);
    nor[k] = (a * l * 0.5 + 0.5) * 255; nor[k + 1] = (b * l * 0.5 + 0.5) * 255; nor[k + 2] = (l * 0.5 + 0.5) * 255; nor[k + 3] = 255;
    rug[k] = rug[k + 1] = rug[k + 2] = mistura(74, 118, liso[k] / 255); rug[k + 3] = 255;
  }
  const textura = (dados) => {
    const q = document.createElement('canvas'); q.width = q.height = n;
    q.getContext('2d').putImageData(new ImageData(dados, n, n), 0, 0);
    const t = new THREE.CanvasTexture(q); t.anisotropy = 8; return t;
  };
  return { normalMap: textura(nor), roughnessMap: textura(rug) };
}
function pontinhos(x, n) {
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; x.beginPath(); x.arc(n / 2 + Math.cos(a) * n * 0.462, n / 2 + Math.sin(a) * n * 0.462, n * 0.0085, 0, 7); x.fill(); }
}
function linhaDeTexto(x, texto, px, y, n, max = 0.8) {
  x.font = `800 ${px * n}px Bricolage, Manrope, sans-serif`;
  const l = x.measureText(texto).width;
  if (l > max * n) x.font = `800 ${(px * n * max * n) / l}px Bricolage, Manrope, sans-serif`;
  x.fillText(texto, n / 2, y * n);
}
function moedaMateriais(simbolo, n, instancias) {
  const cor = instancias ? 0xffffff : ouro();
  const m = cunho((x, k) => { pontinhos(x, k); linhaDeTexto(x, simbolo, 0.66, 0.725, k); }, n);
  return [
    new THREE.MeshStandardMaterial({ color: cor, envMap: luz, envMapIntensity: 1.35, metalness: 1, roughness: 0.75, ...m }),
    new THREE.MeshStandardMaterial({ color: cor, envMap: luz, envMapIntensity: 1.35, metalness: 1, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: cor, envMap: luz, envMapIntensity: 1.35, metalness: 1, roughness: 0.3, bumpMap: serrilha(), bumpScale: 0.7 }),
  ];
}
let _serrilha = null;
function serrilha() {
  if (_serrilha) return _serrilha;
  const c = document.createElement('canvas'); c.width = 16; c.height = 4;
  const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) { const v = 128 + 127 * Math.cos((i / 16) * Math.PI * 2); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, 0, 1, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(72, 1); t.anisotropy = 8;
  return (_serrilha = t);
}
function moedasDoMes(pecas) {
  const grupo = new THREE.Group(), mats = moedaMateriais('$', 512, true);
  const malhas = [pecas.faces, pecas.aro, pecas.borda].map((g, i) => {
    const m = new THREE.InstancedMesh(g, mats[i], N);
    m.receiveShadow = true; m.castShadow = i !== 1; m.frustumCulled = false; // o aro não muda a silhueta da sombra
    grupo.add(m); return m;
  });
  malhas[0].setColorAt(0, new THREE.Color(1, 1, 1));
  for (const m of malhas) { m.instanceMatrix = malhas[0].instanceMatrix; m.instanceColor = malhas[0].instanceColor; }
  return {
    grupo,
    poe(i, m, c) { malhas[0].setMatrixAt(i, m); malhas[0].setColorAt(i, c); },
    pronto() { malhas[0].instanceMatrix.needsUpdate = true; malhas[0].instanceColor.needsUpdate = true; },
  };
}
/* a moeda do preço: cara "30 dias grátis", coroa "R$ 9,90 por mês" */
function moedaGrande(pecas) {
  const grupo = new THREE.Group(), n = 1024;
  const base = { color: ouro(), envMap: luz, envMapIntensity: 1.35, metalness: 1, roughness: 0.75 };
  const cara = cunho((x, k) => { pontinhos(x, k); linhaDeTexto(x, '30', 0.5, 0.57, k); linhaDeTexto(x, 'dias grátis', 0.15, 0.755, k, 0.7); }, n);
  const coroa = cunho((x, k) => { pontinhos(x, k); linhaDeTexto(x, 'R$', 0.15, 0.3, k); linhaDeTexto(x, '9,90', 0.36, 0.605, k, 0.8); linhaDeTexto(x, 'por mês', 0.13, 0.765, k, 0.7); }, n);
  const disco = new THREE.CircleGeometry(0.445, 96);
  const f = new THREE.Mesh(disco, new THREE.MeshStandardMaterial({ ...base, ...cara }));
  const t = new THREE.Mesh(disco, new THREE.MeshStandardMaterial({ ...base, ...coroa }));
  f.position.z = 0.026; t.position.z = -0.026; t.rotation.y = Math.PI;
  const aro = new THREE.Mesh(pecas.aro, new THREE.MeshStandardMaterial({ color: ouro(), envMap: luz, envMapIntensity: 1.35, metalness: 1, roughness: 0.18 }));
  const borda = new THREE.Mesh(pecas.borda, new THREE.MeshStandardMaterial({ color: ouro(), envMap: luz, envMapIntensity: 1.35, metalness: 1, roughness: 0.28, bumpMap: serrilha(), bumpScale: 0.7 }));
  aro.castShadow = true;
  grupo.add(f, t, aro, borda);
  grupo.userData.alvo = f;
  return grupo;
}

/* bloco de acrílico em volta do celular: quase invisível de frente, aceso nas quinas */
function acrilico() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { forca: { value: 0 } },
    vertexShader: 'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float forca; varying vec3 n,v;
      void main(){
        float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);
        vec3 r=reflect(-normalize(v),normalize(n));
        float faixa=smoothstep(.02,.0,abs(r.x+r.y*.35-.55)-.06)*.35+smoothstep(.02,.0,abs(r.x+r.y*.35-.32)-.02)*.25;
        vec3 c=mix(vec3(1.),vec3(.36,.33,.9),f);
        gl_FragColor=vec4(c,(.10+f*.75+faixa)*forca);
        #include <colorspace_fragment>
      }`,
  });
  const b = new THREE.Mesh(extrusao(retangulo(3.0, 5.35, 0.22), 1.15, 0.09, 6), m);
  b.renderOrder = 5;
  return b;
}

function sombraMacia() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(24,20,90,1)'); g.addColorStop(0.5, 'rgba(24,20,90,.42)'); g.addColorStop(1, 'rgba(24,20,90,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = -1;
  return m;
}
