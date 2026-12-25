/* Página: cabeçalho e simulador. A cena 3D fica em cena.js e lê window.contaAi.mes. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var brl0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  var api = window.contaAi = { mes: { renda: 4500, gastei: 1350, contas: 1200, guardar: 400, livre: 1550 } };

  /* ---------- simulador: a mesma conta do app ---------- */
  var ids = ['renda', 'gastei', 'contas', 'guardar', 'dias'];
  var hoje = new Date();
  $('dias').value = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate() - hoje.getDate() + 1;

  function calcular() {
    var v = {};
    ids.forEach(function (k) {
      var e = $(k);
      v[k] = +e.value;
      e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min) * 100) + '%');
      var texto = k === 'dias' ? v[k] + (v[k] === 1 ? ' dia' : ' dias') : brl0.format(v[k]);
      e.previousElementSibling.textContent = texto;
      e.setAttribute('aria-valuetext', texto);
    });
    var livre = v.renda - v.gastei - v.contas - v.guardar;
    var falta = livre < 0;
    $('res-rotulo').textContent = falta ? 'Neste mês, faltam' : 'Você pode gastar por dia';
    $('res-valor').textContent = brl.format(falta ? -livre : livre / v.dias);
    $('res-nota').textContent = falta
      ? 'Os gastos, as contas e o que você quer guardar passam da renda.'
      : 'Sobram ' + brl0.format(livre) + ' depois das contas e do que você quer guardar.';
    document.querySelector('.resultado').classList.toggle('falta', falta);
    api.mes = { renda: v.renda, gastei: v.gastei, contas: v.contas, guardar: v.guardar, livre: Math.max(0, livre) };
    document.querySelectorAll('#rotulos p').forEach(function (p) {
      p.firstElementChild.textContent = brl0.format(api.mes[p.dataset.pilha]);
    });
  }
  $('conta').addEventListener('input', calcular);
  $('conta').addEventListener('submit', function (e) { e.preventDefault(); });
  calcular();

  /* ---------- a cena 3D não chegou (rede, navegador antigo): mostra as telas em imagem ---------- */
  setTimeout(function () {
    var c = document.documentElement.classList;
    if (!c.contains('pronta')) c.add('sem-3d');
  }, 8000);

  /* ---------- cabeçalho: some ao descer, volta ao subir, na cor da seção ---------- */
  var topo = $('cabecalho'), secoes = [].slice.call(document.querySelectorAll('main > section'));
  var antes = window.scrollY, pedido = 0;
  function cor(s) {
    if (s.classList.contains('noite')) return '#17144a';
    if (s.classList.contains('lilas')) return '#d9daff';
    if (s.classList.contains('claro')) return '#f1f1ff';
    return '#3730a3';
  }
  function cabecalho() {
    pedido = 0;
    var y = window.scrollY;
    if (Math.abs(y - antes) > 4) { topo.classList.toggle('some', y > antes && y > 120); antes = y; }
    topo.classList.toggle('solto', y > 40);
    var s = secoes[0];
    for (var i = 0; i < secoes.length; i++) if (secoes[i].getBoundingClientRect().top <= 34) s = secoes[i];
    topo.classList.toggle('no-claro', s.classList.contains('claro'));
    topo.style.setProperty('--sob', cor(s));
  }
  window.addEventListener('scroll', function () { if (!pedido) pedido = requestAnimationFrame(cabecalho); }, { passive: true });
  cabecalho();
})();
