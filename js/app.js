'use strict';
/* Projeto Catálogo Online — MRL Marques
   Vitrine pública + carrinho + pedido pelo WhatsApp + painel da loja.

   DOIS MODOS:
   - DEMONSTRAÇÃO (URL_PLANILHA vazio): dados fictícios isolados neste
     navegador (localStorage), painel aberto sem senha, selo de demonstração.
   - REAL (URL_PLANILHA preenchido): produtos/categorias/configurações vêm
     da planilha Google via Apps Script; o painel exige a senha guardada na
     propriedade SENHA_CATALOGO do script; cada pedido é salvo na planilha
     antes de abrir o WhatsApp (se a planilha falhar, o pedido ainda vai).

   TODO para ligar o modo real: cole abaixo a URL /exec da implantação do
   Apps Script (apps-script/Codigo.gs) na planilha da loja. */
const URL_PLANILHA = 'https://script.google.com/macros/s/AKfycbxihRr4nnyXUxkvIgJKZz1JV2P4AUjQmc6eGoPbfvxmBihablHqXzX6132etzSbQKnN/exec';
const WHATSAPP_MRL = '5512991421077';
const CHAVE_DEMO = 'mrl-catalogo-demo-v1';
const CHAVE_CART = 'mrl-catalogo-carrinho-v1';
const STATUS_PEDIDO = ['Novo', 'Confirmado', 'Em separação', 'Saiu para entrega', 'Concluído', 'Cancelado'];
const FOTO_PADRAO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><rect width="800" height="800" fill="#0a0a0c"/>' +
  '<polygon points="400,180 590,290 590,510 400,620 210,510 210,290" fill="none" stroke="#f5c518" stroke-width="12"/>' +
  '<text x="400" y="415" text-anchor="middle" font-family="monospace" font-size="54" font-weight="bold" fill="#f5c518">SEM FOTO</text></svg>');

const $ = (id) => document.getElementById(id);
const demo = () => !URL_PLANILHA;
const moeda = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const hojeISO = () => new Date().toISOString().slice(0, 10);
const novoId = (p) => p + '-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
const precoFinal = (p) => (Number(p.precoPromo) > 0 && Number(p.precoPromo) < Number(p.preco)) ? Number(p.precoPromo) : Number(p.preco);
const fotoSrc = (p) => (p && p.foto) ? p.foto : FOTO_PADRAO;

/* Confirmação com diálogo próprio: o confirm() nativo não aparece em
   PWA instalado na tela de início do iOS (retorna falso sem mostrar nada),
   o que deixava os botões de excluir "mortos" no iPhone. */
function confirmarAcao(texto, rotuloOk) {
  return new Promise((resolve) => {
    const dlg = $('dlg-confirmar');
    $('confirmar-texto').textContent = texto;
    $('confirmar-ok').textContent = rotuloOk || 'Excluir';
    const limpar = () => {
      $('confirmar-ok').onclick = null;
      $('confirmar-cancelar').onclick = null;
      dlg.oncancel = null;
    };
    $('confirmar-ok').onclick = () => { limpar(); dlg.close(); resolve(true); };
    $('confirmar-cancelar').onclick = () => { limpar(); dlg.close(); resolve(false); };
    dlg.oncancel = () => { limpar(); resolve(false); };
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else resolve(window.confirm(texto));
  });
}
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('mostra');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('mostra'), 3400);
}

/* ---------------- dados de demonstração ---------------- */
function seedDemo() {
  const prod = (id, nome, categoria, preco, precoPromo, descricao, variacoes, foto, destaque) =>
    ({ id, nome, categoria, preco, precoPromo, descricao, variacoes, foto: 'assets/' + foto + '.jpg', destaque: !!destaque, ativo: true });
  return {
    config: {
      nomeLoja: 'Projeto Catálogo Online', whatsapp: WHATSAPP_MRL, taxaEntrega: 7,
      horario: 'Seg a Sáb, 8h às 18h', endereco: 'Rua das Flores, 123 — Centro'
    },
    categorias: ['Eletrônicos', 'Casa', 'Acessórios', 'Presentes'],
    produtos: [
      prod('prod-1', 'Fone Bluetooth com estojo', 'Eletrônicos', 119.9, 89.9, 'Fone sem fio com estojo de carga, microfone e até 20h de bateria.', 'Preto, Branco', 'fone', true),
      prod('prod-2', 'Caixa de som portátil', 'Eletrônicos', 159.9, 0, 'Som potente, Bluetooth e bateria recarregável para o dia todo.', 'Preto, Azul', 'caixa-som', false),
      prod('prod-3', 'Relógio digital esportivo', 'Eletrônicos', 99.9, 79.9, 'Cronômetro, alarme e resistência à água para o treino.', 'Preto, Verde', 'relogio', false),
      prod('prod-4', 'Garrafa térmica 750ml', 'Casa', 59.9, 0, 'Mantém a bebida gelada por até 24h. Aço inox, sem vazar.', 'Preto, Prata, Rosa', 'garrafa', true),
      prod('prod-5', 'Luminária LED de mesa', 'Casa', 84.9, 69.9, 'Três intensidades de luz e braço articulado.', '', 'luminaria', false),
      prod('prod-6', 'Organizador de mesa', 'Casa', 44.9, 0, 'Compartimentos para canetas, celular e miudezas.', 'Branco, Preto', 'organizador', false),
      prod('prod-7', 'Caneca de cerâmica 350ml', 'Casa', 34.9, 0, 'Cerâmica esmaltada, pode ir ao micro-ondas.', 'Branco, Amarelo', 'caneca', false),
      prod('prod-8', 'Vela aromática', 'Presentes', 39.9, 29.9, 'Fragrância suave de baunilha, queima por até 30h.', 'Baunilha, Lavanda', 'vela', false),
      prod('prod-9', 'Kit presente especial', 'Presentes', 129.9, 99.9, 'Caixa presenteável com caneca, vela e cartão.', '', 'kit-presente', true),
      prod('prod-10', 'Mochila urbana impermeável', 'Acessórios', 189.9, 0, 'Bolso para notebook de 15", tecido impermeável e alças reforçadas.', 'Preto, Cinza', 'mochila', false),
      prod('prod-11', 'Óculos de sol UV400', 'Acessórios', 79.9, 59.9, 'Proteção UV400 e armação leve.', 'Preto, Marrom', 'oculos', false),
      prod('prod-12', 'Carteira de couro', 'Acessórios', 69.9, 0, 'Couro legítimo com porta-cartões e bolso para cédulas.', 'Marrom, Preto', 'carteira', false)
    ],
    pedidos: [
      { id: 'ped-1', numero: 1041, cliente: 'Maria Silva', telefone: '(12) 98888-1111', entrega: 'Entrega', endereco: 'Rua A, 100 — Centro', pagamento: 'Pix', troco: 0, subtotal: 149.8, taxa: 7, total: 156.8, status: 'Concluído', criadoEm: hojeISO(), itens: [{ produtoId: 'prod-4', nome: 'Garrafa térmica 750ml', variacao: 'Preto', qtd: 2, preco: 59.9 }, { produtoId: 'prod-7', nome: 'Caneca de cerâmica 350ml', variacao: 'Branco', qtd: 1, preco: 34.9 }] },
      { id: 'ped-2', numero: 1042, cliente: 'João Santos', telefone: '(12) 97777-2222', entrega: 'Retirada', endereco: '', pagamento: 'Cartão', troco: 0, subtotal: 89.9, taxa: 0, total: 89.9, status: 'Confirmado', criadoEm: hojeISO(), itens: [{ produtoId: 'prod-1', nome: 'Fone Bluetooth com estojo', variacao: 'Branco', qtd: 1, preco: 89.9 }] },
      { id: 'ped-3', numero: 1043, cliente: 'Ana Oliveira', telefone: '(12) 96666-3333', entrega: 'Entrega', endereco: 'Av. Central, 500 — Jardim', pagamento: 'Dinheiro', troco: 100, subtotal: 59.8, taxa: 7, total: 66.8, status: 'Novo', criadoEm: hojeISO(), itens: [{ produtoId: 'prod-8', nome: 'Vela aromática', variacao: 'Lavanda', qtd: 2, preco: 29.9 }] }
    ],
    seq: 1044
  };
}

let estado = seedDemo();
let carrinho = [];
let filtroCategoria = 'Todos';
let buscaTexto = '';
let senhaPainel = '';
let painelAberto = false;
let detalheAtual = null;
let detalheQtd = 1;
let pedidoPendente = null;
let fotoForm = ''; // foto escolhida no formulário de produto (data URL ou caminho)
let viewAtual = 'vitrine';
let carregandoCatalogo = false;

function salvarDemo() {
  if (!demo()) return;
  try { localStorage.setItem(CHAVE_DEMO, JSON.stringify(estado)); }
  catch (e) { toast('Espaço do navegador cheio. Remova fotos enviadas ou restaure a demonstração.'); }
}
function carregarDemo() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_DEMO) || 'null');
    if (salvo && salvo.produtos && salvo.config) estado = salvo;
  } catch (e) { /* mantém o seed */ }
  try { carrinho = JSON.parse(localStorage.getItem(CHAVE_CART) || '[]'); } catch (e) { carrinho = []; }
}
function salvarCarrinho() { try { localStorage.setItem(CHAVE_CART, JSON.stringify(carrinho)); } catch (e) {} }

/* ---------------- comunicação com a planilha (modo real) ---------------- */
async function apiGet(params) {
  const url = URL_PLANILHA + '?' + new URLSearchParams(params).toString();
  const r = await fetch(url);
  return r.json();
}
async function apiPost(corpo, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs || 15000);
  try {
    const r = await fetch(URL_PLANILHA, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo)
    });
    return await r.json();
  } finally { clearTimeout(t); }
}
async function carregarReal() {
  const dados = await apiGet({ acao: 'dados' });
  if (!dados.ok) throw new Error(dados.erro || 'erro');
  estado.config = Object.assign(estado.config, dados.config || {});
  estado.categorias = dados.categorias || [];
  estado.produtos = dados.produtos || [];
}

/* ---------------- vitrine ---------------- */
function aplicarConfig() {
  const c = estado.config;
  $('nome-loja').textContent = c.nomeLoja || 'Projeto Catálogo Online';
  document.title = (c.nomeLoja || 'Catálogo Online') + ' — MRL Marques';
  $('info-horario').textContent = c.horario || '';
  $('info-taxa').textContent = 'Entrega ' + moeda(c.taxaEntrega);
  $('selo-demo').classList.toggle('oculto', !demo());
  $('selo-demo-painel').classList.toggle('oculto', !demo());
  $('bloco-restaurar').classList.toggle('oculto', !demo());
  $('cta-mrl').href = 'https://wa.me/' + WHATSAPP_MRL + '?text=' +
    encodeURIComponent('Olá! Vi a demonstração do catálogo online e quero um para a minha loja.');
}
function renderChips() {
  const cats = ['Todos', 'Promoções'].concat(estado.categorias);
  $('chips').innerHTML = cats.map((c) =>
    '<button type="button" class="chip' + (filtroCategoria === c ? ' ativo' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('');
  $('chips').querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
    filtroCategoria = b.dataset.cat; renderChips(); renderGrade();
  }));
}
function produtosVisiveis() {
  return estado.produtos.filter((p) => {
    if (!p.ativo) return false;
    if (filtroCategoria === 'Promoções' && !(Number(p.precoPromo) > 0 && Number(p.precoPromo) < Number(p.preco))) return false;
    if (filtroCategoria !== 'Todos' && filtroCategoria !== 'Promoções' && p.categoria !== filtroCategoria) return false;
    if (buscaTexto && !semAcento(p.nome + ' ' + p.categoria).includes(semAcento(buscaTexto))) return false;
    return true;
  }).sort((a, b) => (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0));
}
function htmlPreco(p) {
  const promo = Number(p.precoPromo) > 0 && Number(p.precoPromo) < Number(p.preco);
  return (promo ? '<span class="de">' + moeda(p.preco) + '</span>' : '') +
    '<span class="por">' + moeda(precoFinal(p)) + '</span>';
}
function renderGrade() {
  const lista = produtosVisiveis();
  $('vitrine-vazia').classList.toggle('oculto', lista.length > 0 || carregandoCatalogo);
  $('grade').innerHTML = lista.map((p) => {
    const promo = Number(p.precoPromo) > 0 && Number(p.precoPromo) < Number(p.preco);
    const off = promo ? Math.round((1 - p.precoPromo / p.preco) * 100) : 0;
    return '<article class="card">' +
      '<div class="ph"><img src="' + esc(fotoSrc(p)) + '" alt="' + esc(p.nome) + '" loading="lazy" referrerpolicy="no-referrer">' +
      (promo ? '<span class="tag">-' + off + '%</span>' : '') +
      (p.destaque ? '<span class="tag destaque">DESTAQUE</span>' : '') + '</div>' +
      '<div class="corpo"><div class="cat">' + esc(p.categoria) + '</div>' +
      '<h3>' + esc(p.nome) + '</h3><p class="desc">' + esc(p.descricao || '') + '</p>' +
      '<div class="preco">' + htmlPreco(p) + '</div>' +
      '<button type="button" class="btn" data-ver="' + esc(p.id) + '">Ver e pedir</button></div></article>';
  }).join('');
  $('grade').querySelectorAll('[data-ver]').forEach((b) =>
    b.addEventListener('click', () => abrirDetalhe(b.dataset.ver)));
}
function abrirDetalhe(id) {
  const p = estado.produtos.find((x) => x.id === id);
  if (!p) return;
  detalheAtual = p; detalheQtd = 1;
  $('det-foto').src = fotoSrc(p); $('det-foto').alt = p.nome;
  $('det-cat').textContent = p.categoria;
  $('det-nome').textContent = p.nome;
  $('det-desc').textContent = p.descricao || '';
  $('det-preco').innerHTML = htmlPreco(p);
  const vars = String(p.variacoes || '').split(',').map((v) => v.trim()).filter(Boolean);
  $('det-var-wrap').classList.toggle('oculto', vars.length === 0);
  $('det-variacao').innerHTML = vars.map((v) => '<option>' + esc(v) + '</option>').join('');
  $('det-qtd').textContent = '1';
  $('dlg-detalhe').showModal();
  atualizarBarraCarrinho();
}

/* ---------------- carrinho e checkout ---------------- */
function abrirCarrinho() {
  renderCarrinho();
  $('dlg-carrinho').showModal();
  atualizarBarraCarrinho();
}
function atualizarContador() {
  $('cart-count').textContent = carrinho.reduce((s, i) => s + i.qtd, 0);
  atualizarBarraCarrinho();
}
/* Barra fixa do carrinho no celular/tablet (CSS esconde no desktop, onde o
   cabeçalho já mostra o botão). Some com carrinho vazio, fora da vitrine ou
   com qualquer diálogo aberto (detalhe, carrinho, prévia, confirmação). */
function atualizarBarraCarrinho() {
  const qtd = carrinho.reduce((s, i) => s + i.qtd, 0);
  const dialogoAberto = document.querySelector('dialog[open]');
  const mostrar = qtd > 0 && viewAtual === 'vitrine' && !dialogoAberto;
  const barra = $('barra-carrinho');
  barra.classList.toggle('visivel', mostrar);
  document.body.classList.toggle('com-barra-carrinho', mostrar);
  if (mostrar) {
    $('barra-qtd').textContent = qtd + (qtd === 1 ? ' item no carrinho' : ' itens no carrinho');
    $('barra-total').textContent = moeda(totaisCarrinho('Retirada').subtotal);
  }
}
/* Esqueleto de carregamento da vitrine enquanto os produtos vêm da planilha. */
function mostrarSkeleton(mostrar) {
  const skel = $('grade-skeleton');
  if (mostrar && !skel.children.length) {
    skel.innerHTML = Array.from({ length: 6 }, () =>
      '<div class="skel-card"><div class="skel-bloco skel-foto"></div>' +
      '<div class="skel-bloco skel-linha curta"></div><div class="skel-bloco skel-linha"></div>' +
      '<div class="skel-bloco skel-linha preco"></div></div>').join('');
  }
  skel.classList.toggle('oculto', !mostrar);
  $('grade').classList.toggle('oculto', mostrar);
  if (mostrar) $('vitrine-vazia').classList.add('oculto');
}
function adicionarAoCarrinho(produto, variacao, qtd) {
  const chave = produto.id + '|' + variacao;
  const existente = carrinho.find((i) => i.chave === chave);
  if (existente) existente.qtd += qtd;
  else carrinho.push({ chave, produtoId: produto.id, nome: produto.nome, variacao, qtd, preco: precoFinal(produto), foto: fotoSrc(produto) });
  salvarCarrinho(); atualizarContador();
  toast(produto.nome + ' adicionado ao carrinho.');
}
function totaisCarrinho(entrega) {
  const subtotal = carrinho.reduce((s, i) => s + i.qtd * i.preco, 0);
  const taxa = entrega === 'Entrega' && subtotal > 0 ? Number(estado.config.taxaEntrega || 0) : 0;
  return { subtotal, taxa, total: subtotal + taxa };
}
function renderCarrinho() {
  const vazio = carrinho.length === 0;
  $('cart-vazio').classList.toggle('oculto', !vazio);
  $('checkout').classList.toggle('oculto', vazio);
  $('cart-itens').innerHTML = carrinho.map((i, idx) =>
    '<div class="item-carrinho"><img src="' + esc(i.foto) + '" alt="" referrerpolicy="no-referrer">' +
    '<div class="cart-info" style="flex:1;min-width:0"><div class="nome">' + esc(i.nome) + '</div>' +
    '<div class="det">' + (i.variacao ? esc(i.variacao) + ' • ' : '') + moeda(i.preco) + ' un.</div>' +
    '<div class="qtd" style="margin-top:6px"><button type="button" data-menos="' + idx + '">−</button><span>' + i.qtd + '</span><button type="button" data-mais="' + idx + '">+</button></div></div>' +
    '<div class="cart-acoes" style="text-align:right"><div style="font-weight:700;color:var(--dourado)">' + moeda(i.qtd * i.preco) + '</div>' +
    '<button type="button" class="btn ghost pequeno" data-remover="' + idx + '" style="margin-top:6px">Remover</button></div></div>').join('');
  $('cart-itens').querySelectorAll('[data-mais]').forEach((b) => b.addEventListener('click', () => { carrinho[+b.dataset.mais].qtd++; salvarCarrinho(); atualizarContador(); renderCarrinho(); }));
  $('cart-itens').querySelectorAll('[data-menos]').forEach((b) => b.addEventListener('click', () => {
    const i = carrinho[+b.dataset.menos]; i.qtd--;
    if (i.qtd < 1) carrinho.splice(+b.dataset.menos, 1);
    salvarCarrinho(); atualizarContador(); renderCarrinho();
  }));
  $('cart-itens').querySelectorAll('[data-remover]').forEach((b) => b.addEventListener('click', () => {
    carrinho.splice(+b.dataset.remover, 1); salvarCarrinho(); atualizarContador(); renderCarrinho();
  }));
  atualizarTotais();
}
function atualizarTotais() {
  const entrega = $('ck-entrega').value;
  $('ck-endereco-wrap').classList.toggle('oculto', entrega !== 'Entrega');
  $('ck-troco-wrap').classList.toggle('oculto', $('ck-pagamento').value !== 'Dinheiro');
  const t = totaisCarrinho(entrega);
  $('ck-totais').innerHTML =
    'Subtotal: ' + moeda(t.subtotal) + '<br>' +
    (entrega === 'Entrega' ? 'Taxa de entrega: ' + moeda(t.taxa) + '<br>' : 'Retirada na loja: sem taxa<br>') +
    '<span class="total">Total: ' + moeda(t.total) + '</span>';
  $('ck-enviar').disabled = carrinho.length === 0;
}
function montarMensagem(pedido) {
  const linhas = ['Olá, ' + estado.config.nomeLoja + '! Quero fazer um pedido:', ''];
  pedido.itens.forEach((i) => {
    linhas.push('• ' + i.qtd + 'x ' + i.nome + (i.variacao ? ' (' + i.variacao + ')' : '') + ' — ' + moeda(i.qtd * i.preco));
  });
  linhas.push('', 'Subtotal: ' + moeda(pedido.subtotal));
  if (pedido.entrega === 'Entrega') linhas.push('Taxa de entrega: ' + moeda(pedido.taxa));
  linhas.push('Total: ' + moeda(pedido.total), '');
  linhas.push('Nome: ' + pedido.cliente);
  if (pedido.telefone) linhas.push('WhatsApp: ' + pedido.telefone);
  linhas.push(pedido.entrega === 'Entrega' ? 'Entrega: ' + pedido.endereco : 'Retirada na loja');
  linhas.push('Pagamento: ' + pedido.pagamento +
    (pedido.pagamento === 'Dinheiro' && pedido.troco > 0 ? ' (troco para ' + moeda(pedido.troco) + ')' : ''));
  return linhas.join('\n');
}
async function prepararEnvio() {
  const nome = $('ck-nome').value.trim();
  if (!nome) { toast('Informe seu nome para enviar o pedido.'); $('ck-nome').focus(); return; }
  const entrega = $('ck-entrega').value;
  const endereco = $('ck-endereco').value.trim();
  if (entrega === 'Entrega' && !endereco) { toast('Informe o endereço de entrega.'); $('ck-endereco').focus(); return; }
  const t = totaisCarrinho(entrega);
  pedidoPendente = {
    id: novoId('ped'), numero: estado.seq || (estado.pedidos.length + 1),
    cliente: nome, telefone: $('ck-telefone').value.trim(), entrega, endereco,
    pagamento: $('ck-pagamento').value, troco: Number($('ck-troco').value || 0),
    subtotal: t.subtotal, taxa: t.taxa, total: t.total, status: 'Novo', criadoEm: hojeISO(),
    itens: carrinho.map((i) => ({ produtoId: i.produtoId, nome: i.nome, variacao: i.variacao, qtd: i.qtd, preco: i.preco }))
  };
  $('previa-texto').textContent = montarMensagem(pedidoPendente);
  $('dlg-carrinho').close();
  $('dlg-previa').showModal();
}
async function enviarPedido() {
  if (!pedidoPendente) return;
  const pedido = pedidoPendente;
  const btn = $('previa-enviar');
  btn.disabled = true; btn.textContent = 'Registrando pedido...';
  if (demo()) {
    estado.pedidos.unshift(pedido);
    estado.seq = (estado.seq || pedido.numero) + 1;
    salvarDemo();
  } else {
    try { await apiPost({ acao: 'registrarPedido', pedido }, 8000); }
    catch (e) { /* planilha inacessível: o pedido ainda vai pelo WhatsApp */ }
  }
  const numeroLoja = String(estado.config.whatsapp || WHATSAPP_MRL).replace(/\D/g, '');
  const destino = numeroLoja.length >= 12 ? numeroLoja : '55' + numeroLoja;
  window.open('https://wa.me/' + destino + '?text=' + encodeURIComponent(montarMensagem(pedido)), '_blank');
  carrinho = []; salvarCarrinho(); atualizarContador();
  pedidoPendente = null;
  btn.disabled = false; btn.textContent = 'Abrir WhatsApp e enviar';
  $('dlg-previa').close();
  toast('Pedido enviado! A loja confirma pelo WhatsApp.');
  if (painelAberto) renderPainel();
}

/* ---------------- painel da loja ---------------- */
function mostrarView(nome) {
  viewAtual = nome;
  ['vitrine', 'login', 'painel'].forEach((v) => $('view-' + v).classList.toggle('oculto', v !== nome));
  window.scrollTo({ top: 0 });
  atualizarBarraCarrinho();
}
async function abrirPainel() {
  if (demo()) { painelAberto = true; mostrarView('painel'); renderPainel(); return; }
  if (senhaPainel) { painelAberto = true; mostrarView('painel'); renderPainel(); return; }
  mostrarView('login');
  setTimeout(() => $('login-senha').focus(), 60);
}
async function entrarPainel() {
  const senha = $('login-senha').value;
  if (!senha) { toast('Digite a senha do painel.'); return; }
  const btn = $('btn-entrar'); btn.disabled = true; btn.textContent = 'Entrando...';
  try {
    const dados = await apiGet({ acao: 'painel', chave: senha });
    if (!dados.ok) {
      toast(dados.erro === 'senha_nao_configurada'
        ? 'A senha do painel ainda não foi configurada na planilha (propriedade SENHA_CATALOGO).'
        : 'Senha incorreta.');
      return;
    }
    senhaPainel = senha;
    estado.config = Object.assign(estado.config, dados.config || {});
    estado.categorias = dados.categorias || [];
    estado.produtos = dados.produtos || [];
    estado.pedidos = dados.pedidos || [];
    painelAberto = true;
    aplicarConfig(); renderChips(); renderGrade();
    mostrarView('painel'); renderPainel();
  } catch (e) { toast('Não consegui falar com a planilha. Confira a conexão e tente de novo.'); }
  finally { btn.disabled = false; btn.textContent = 'Entrar'; }
}
async function sincronizar(acao, corpo) {
  if (demo()) { salvarDemo(); return true; }
  try {
    const r = await apiPost(Object.assign({ acao, chave: senhaPainel }, corpo));
    if (!r.ok) { toast('A planilha recusou: ' + (r.erro || 'erro')); return false; }
    return true;
  } catch (e) { toast('Não consegui salvar na planilha. Tente de novo.'); return false; }
}
function trocarAba(aba) {
  document.querySelectorAll('#abas .chip').forEach((c) => c.classList.toggle('ativo', c.dataset.aba === aba));
  ['resumo', 'pedidos', 'produtos', 'categorias', 'config'].forEach((a) =>
    $('aba-' + a).classList.toggle('oculto', a !== aba));
}
function renderPainel() {
  renderResumo(); renderPedidos(); renderProdutosPainel(); renderCategoriasPainel(); preencherConfig();
  preencherCategoriasForm();
}
function renderResumo() {
  const hoje = estado.pedidos.filter((p) => p.criadoEm === hojeISO() && p.status !== 'Cancelado');
  const valorHoje = hoje.reduce((s, p) => s + Number(p.total || 0), 0);
  const novos = estado.pedidos.filter((p) => p.status === 'Novo').length;
  const ativos = estado.produtos.filter((p) => p.ativo).length;
  $('cards-resumo').innerHTML =
    [['Pedidos hoje', hoje.length], ['Valor de hoje', moeda(valorHoje)],
     ['Pedidos novos', novos], ['Produtos ativos', ativos]]
      .map((c) => '<div class="resumo"><div class="num">' + c[1] + '</div><div class="rot">' + c[0] + '</div></div>').join('');
  const contagem = {};
  estado.pedidos.filter((p) => p.status !== 'Cancelado').forEach((p) =>
    (p.itens || []).forEach((i) => { contagem[i.nome] = (contagem[i.nome] || 0) + i.qtd; }));
  const top = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, 5);
  $('mais-pedidos').innerHTML = top.length
    ? top.map((t) => '<div class="lista-item"><div class="cresce"><div class="nome">' + esc(t[0]) + '</div></div><strong>' + t[1] + ' un.</strong></div>').join('')
    : '<p class="ajuda">Nenhum pedido ainda.</p>';
}
function renderPedidos() {
  const filtro = $('filtro-status').value;
  const lista = estado.pedidos.filter((p) => !filtro || p.status === filtro);
  $('lista-pedidos').innerHTML = lista.length ? lista.map((p) => {
    const itens = (p.itens || []).map((i) => i.qtd + 'x ' + esc(i.nome) + (i.variacao ? ' (' + esc(i.variacao) + ')' : '')).join('<br>');
    const classe = p.status === 'Concluído' ? ' concluido' : p.status === 'Cancelado' ? ' cancelado' : '';
    return '<div class="lista-item" style="align-items:flex-start"><div class="cresce">' +
      '<div class="nome">Pedido #' + esc(p.numero) + ' — ' + esc(p.cliente) + '</div>' +
      '<div class="det">' + itens + '<br>' + esc(p.entrega) + (p.endereco ? ': ' + esc(p.endereco) : '') +
      ' • ' + esc(p.pagamento) + (p.telefone ? ' • ' + esc(p.telefone) : '') + ' • ' + esc(p.criadoEm || '') + '</div></div>' +
      '<div class="pedido-acoes" style="text-align:right"><div style="font-weight:700;color:var(--dourado)">' + moeda(p.total) + '</div>' +
      '<span class="status' + classe + '">' + esc(p.status) + '</span>' +
      '<select class="txt" data-status="' + esc(p.id) + '" style="margin-top:8px;padding:8px">' +
      STATUS_PEDIDO.map((s) => '<option' + (s === p.status ? ' selected' : '') + '>' + s + '</option>').join('') +
      '</select></div></div>';
  }).join('') : '<p class="ajuda">Nenhum pedido neste status.</p>';
  $('lista-pedidos').querySelectorAll('[data-status]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      const pedido = estado.pedidos.find((p) => p.id === sel.dataset.status);
      if (!pedido) return;
      const anterior = pedido.status;
      pedido.status = sel.value;
      if (!(await sincronizar('atualizarStatusPedido', { id: pedido.id, status: sel.value }))) pedido.status = anterior;
      renderPedidos(); renderResumo();
      toast('Pedido #' + pedido.numero + ': ' + pedido.status);
    }));
}
function renderProdutosPainel() {
  $('lista-produtos').innerHTML = estado.produtos.length ? estado.produtos.map((p) =>
    '<div class="lista-item"><img src="' + esc(fotoSrc(p)) + '" alt="" referrerpolicy="no-referrer">' +
    '<div class="cresce"><div class="nome">' + esc(p.nome) + (p.ativo ? '' : ' <span style="color:var(--vermelho)">(pausado)</span>') + '</div>' +
    '<div class="det">' + esc(p.categoria) + ' • ' + moeda(precoFinal(p)) + (p.destaque ? ' • destaque' : '') + '</div></div>' +
    '<button type="button" class="btn ghost pequeno" data-editar="' + esc(p.id) + '">Editar</button>' +
    '<button type="button" class="btn perigo pequeno" data-excluir="' + esc(p.id) + '">Excluir</button></div>').join('')
    : '<p class="ajuda">Nenhum produto cadastrado.</p>';
  $('lista-produtos').querySelectorAll('[data-editar]').forEach((b) =>
    b.addEventListener('click', () => editarProduto(b.dataset.editar)));
  $('lista-produtos').querySelectorAll('[data-excluir]').forEach((b) =>
    b.addEventListener('click', async () => {
      const p = estado.produtos.find((x) => x.id === b.dataset.excluir);
      if (!p) return;
      if (!(await confirmarAcao('Excluir o produto "' + p.nome + '"? Ele sai da vitrine e do painel.', 'Excluir produto'))) return;
      const anteriores = estado.produtos;
      estado.produtos = estado.produtos.filter((x) => x.id !== p.id);
      renderProdutosPainel(); renderGrade(); renderResumo();
      if (!(await sincronizar('excluirProduto', { id: p.id }))) {
        estado.produtos = anteriores; // planilha recusou: produto volta
        renderProdutosPainel(); renderGrade(); renderResumo();
        return;
      }
      toast('Produto excluído.');
    }));
}
function preencherCategoriasForm(selecionada) {
  $('pf-categoria').innerHTML = estado.categorias.map((c) =>
    '<option' + (c === selecionada ? ' selected' : '') + '>' + esc(c) + '</option>').join('') +
    '<option value="__nova__">+ Nova categoria…</option>';
  $('pf-nova-cat-wrap').classList.add('oculto');
}
function limparFormProduto() {
  $('prod-form').reset();
  $('pf-id').value = ''; fotoForm = '';
  $('pf-foto-previa').src = FOTO_PADRAO;
  $('pf-foto-remover').classList.add('oculto');
  $('pf-ativo').checked = true;
  $('prod-form-titulo').textContent = 'Novo produto';
  $('pf-salvar').textContent = 'Adicionar produto';
  $('pf-cancelar').classList.add('oculto');
  preencherCategoriasForm(estado.categorias[0]);
}
function editarProduto(id) {
  const p = estado.produtos.find((x) => x.id === id);
  if (!p) return;
  $('pf-id').value = p.id; $('pf-nome').value = p.nome;
  preencherCategoriasForm(p.categoria);
  $('pf-preco').value = p.preco; $('pf-promo').value = p.precoPromo || '';
  $('pf-desc').value = p.descricao || ''; $('pf-variacoes').value = p.variacoes || '';
  fotoForm = p.foto || '';
  $('pf-foto-previa').src = fotoSrc(p);
  $('pf-foto-url').value = /^https?:/.test(fotoForm) ? fotoForm : '';
  $('pf-foto-remover').classList.toggle('oculto', !fotoForm);
  $('pf-destaque').checked = !!p.destaque; $('pf-ativo').checked = !!p.ativo;
  $('prod-form-titulo').textContent = 'Editar produto';
  $('pf-salvar').textContent = 'Salvar alterações';
  $('pf-cancelar').classList.remove('oculto');
  trocarAba('produtos');
  $('prod-form').scrollIntoView({ behavior: 'smooth' });
}
async function garantirCategoria(nome) {
  const limpo = String(nome || '').trim();
  if (!limpo) return '';
  const existente = estado.categorias.find((c) => semAcento(c) === semAcento(limpo));
  if (existente) return existente;
  estado.categorias.push(limpo);
  await sincronizar('salvarCategoria', { nome: limpo });
  return limpo;
}
async function salvarProduto(ev) {
  ev.preventDefault();
  let categoria = $('pf-categoria').value;
  if (categoria === '__nova__') {
    categoria = await garantirCategoria($('pf-nova-cat').value);
    if (!categoria) { toast('Digite o nome da categoria nova.'); $('pf-nova-cat').focus(); return; }
  }
  const urlFoto = $('pf-foto-url').value.trim();
  const foto = urlFoto || fotoForm;
  if (!demo() && foto.startsWith('data:') && foto.length > 950000) {
    toast('A foto ficou grande demais para enviar. Envie uma foto menor ou use uma URL de foto.');
    return;
  }
  const produto = {
    id: $('pf-id').value || novoId('prod'),
    nome: $('pf-nome').value.trim(), categoria,
    preco: Number($('pf-preco').value || 0), precoPromo: Number($('pf-promo').value || 0),
    descricao: $('pf-desc').value.trim(), variacoes: $('pf-variacoes').value.trim(),
    foto, destaque: $('pf-destaque').checked, ativo: $('pf-ativo').checked
  };
  const idx = estado.produtos.findIndex((p) => p.id === produto.id);
  if (idx >= 0) estado.produtos[idx] = produto; else estado.produtos.unshift(produto);
  const ok = await sincronizar('salvarProduto', { produto });
  if (!ok && !demo()) return;
  limparFormProduto(); renderProdutosPainel(); renderCategoriasPainel();
  renderChips(); renderGrade(); renderResumo();
  toast('Produto salvo: ' + produto.nome);
}
function renderCategoriasPainel() {
  $('lista-categorias').innerHTML = estado.categorias.length ? estado.categorias.map((c) => {
    const qtd = estado.produtos.filter((p) => p.categoria === c).length;
    return '<div class="lista-item"><div class="cresce"><div class="nome">' + esc(c) + '</div>' +
      '<div class="det">' + qtd + ' produto(s)</div></div>' +
      '<button type="button" class="btn perigo pequeno" data-excluir-cat="' + esc(c) + '">Excluir</button></div>';
  }).join('') : '<p class="ajuda">Nenhuma categoria.</p>';
  $('lista-categorias').querySelectorAll('[data-excluir-cat]').forEach((b) =>
    b.addEventListener('click', async () => {
      const nome = b.dataset.excluirCat;
      if (!(await confirmarAcao('Excluir a categoria "' + nome + '"? Os produtos dela vão para "Outros".', 'Excluir categoria'))) return;
      const catsAnteriores = estado.categorias;
      const prodsAnteriores = estado.produtos.map((p) => Object.assign({}, p));
      estado.categorias = estado.categorias.filter((c) => c !== nome);
      if (!estado.categorias.some((c) => semAcento(c) === 'outros')) estado.categorias.push('Outros');
      estado.produtos.forEach((p) => { if (p.categoria === nome) p.categoria = 'Outros'; });
      if (!(await sincronizar('excluirCategoria', { nome }))) {
        estado.categorias = catsAnteriores; estado.produtos = prodsAnteriores;
        renderCategoriasPainel(); preencherCategoriasForm(estado.categorias[0]);
        renderChips(); renderGrade(); renderProdutosPainel();
        return;
      }
      if (filtroCategoria === nome) filtroCategoria = 'Todos';
      renderCategoriasPainel(); preencherCategoriasForm(estado.categorias[0]);
      renderChips(); renderGrade(); renderProdutosPainel();
      toast('Categoria excluída.');
    }));
}
function preencherConfig() {
  const c = estado.config;
  $('cf-nome').value = c.nomeLoja || ''; $('cf-whatsapp').value = c.whatsapp || '';
  $('cf-taxa').value = c.taxaEntrega;
  $('cf-horario').value = c.horario || ''; $('cf-endereco').value = c.endereco || '';
}
async function salvarConfig(ev) {
  ev.preventDefault();
  estado.config = {
    nomeLoja: $('cf-nome').value.trim() || 'Projeto Catálogo Online',
    whatsapp: $('cf-whatsapp').value.replace(/\D/g, ''),
    taxaEntrega: Number($('cf-taxa').value || 0),
    horario: $('cf-horario').value.trim(), endereco: $('cf-endereco').value.trim()
  };
  await sincronizar('salvarConfig', { config: estado.config });
  aplicarConfig(); atualizarTotais();
  toast('Configurações salvas.');
}

/* ---------------- foto do aparelho ---------------- */
function processarFoto(arquivo) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const lado = Math.min(img.width, img.height);
      const destino = Math.min(1000, lado);
      const canvas = document.createElement('canvas');
      canvas.width = destino; canvas.height = destino;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, destino, destino);
      URL.revokeObjectURL(url);
      let qualidade = 0.82;
      let dataUrl = canvas.toDataURL('image/jpeg', qualidade);
      while (dataUrl.length > 700000 && qualidade > 0.4) {
        qualidade -= 0.14;
        dataUrl = canvas.toDataURL('image/jpeg', qualidade);
      }
      resolve(dataUrl);
    };
    img.onerror = reject;
    img.src = url;
  });
}

/* ---------------- ligação dos eventos ---------------- */
function ligarEventos() {
  $('busca').addEventListener('input', (e) => { buscaTexto = e.target.value; renderGrade(); });
  $('btn-carrinho').addEventListener('click', abrirCarrinho);
  $('barra-carrinho').addEventListener('click', abrirCarrinho);
  $('btn-painel').addEventListener('click', abrirPainel);
  $('btn-entrar').addEventListener('click', entrarPainel);
  $('login-senha').addEventListener('keydown', (e) => { if (e.key === 'Enter') entrarPainel(); });
  $('btn-voltar-login').addEventListener('click', () => mostrarView('vitrine'));
  $('btn-ver-vitrine').addEventListener('click', () => mostrarView('vitrine'));
  $('btn-sair').addEventListener('click', () => { painelAberto = false; senhaPainel = ''; mostrarView('vitrine'); });
  document.querySelectorAll('#abas .chip').forEach((c) =>
    c.addEventListener('click', () => trocarAba(c.dataset.aba)));
  document.querySelectorAll('[data-fechar]').forEach((b) =>
    b.addEventListener('click', () => $(b.dataset.fechar).close()));
  document.querySelectorAll('dialog').forEach((d) =>
    d.addEventListener('close', () => setTimeout(atualizarBarraCarrinho, 0)));
  // gaveta do detalhe: tocar fora (no fundo escuro) fecha
  $('dlg-detalhe').addEventListener('click', (e) => {
    const r = $('dlg-detalhe').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      $('dlg-detalhe').close();
    }
  });
  // gaveta do detalhe: arrastar a alça para baixo fecha
  const alca = $('det-alca');
  let arrastoY = null;
  alca.addEventListener('pointerdown', (e) => { arrastoY = e.clientY; alca.setPointerCapture(e.pointerId); });
  alca.addEventListener('pointermove', (e) => {
    if (arrastoY === null) return;
    const dy = Math.max(0, e.clientY - arrastoY);
    $('dlg-detalhe').style.transform = 'translateY(' + dy + 'px)';
  });
  const fimArrasto = (e) => {
    if (arrastoY === null) return;
    const dy = e.clientY - arrastoY;
    arrastoY = null;
    $('dlg-detalhe').style.transform = '';
    if (dy > 90) $('dlg-detalhe').close();
  };
  alca.addEventListener('pointerup', fimArrasto);
  alca.addEventListener('pointercancel', fimArrasto);
  // cabeçalho compacto ao rolar (com folga para não piscar)
  const topo = document.querySelector('header.topo');
  let rolagemPendente = false;
  window.addEventListener('scroll', () => {
    if (rolagemPendente) return;
    rolagemPendente = true;
    requestAnimationFrame(() => {
      rolagemPendente = false;
      const y = window.scrollY;
      if (y > 90) topo.classList.add('compacto');
      else if (y < 40) topo.classList.remove('compacto');
    });
  }, { passive: true });
  $('det-menos').addEventListener('click', () => { detalheQtd = Math.max(1, detalheQtd - 1); $('det-qtd').textContent = detalheQtd; });
  $('det-mais').addEventListener('click', () => { detalheQtd = Math.min(99, detalheQtd + 1); $('det-qtd').textContent = detalheQtd; });
  $('det-adicionar').addEventListener('click', () => {
    if (!detalheAtual) return;
    adicionarAoCarrinho(detalheAtual, $('det-variacao').value || '', detalheQtd);
    $('dlg-detalhe').close();
  });
  ['ck-entrega', 'ck-pagamento'].forEach((id) => $(id).addEventListener('change', atualizarTotais));
  $('ck-enviar').addEventListener('click', prepararEnvio);
  $('ck-continuar').addEventListener('click', () => $('dlg-carrinho').close());
  $('previa-enviar').addEventListener('click', enviarPedido);
  $('filtro-status').addEventListener('change', renderPedidos);
  $('prod-form').addEventListener('submit', salvarProduto);
  $('pf-cancelar').addEventListener('click', limparFormProduto);
  $('pf-categoria').addEventListener('change', (e) => {
    $('pf-nova-cat-wrap').classList.toggle('oculto', e.target.value !== '__nova__');
    if (e.target.value === '__nova__') $('pf-nova-cat').focus();
  });
  $('pf-foto-btn').addEventListener('click', () => $('pf-foto-file').click());
  $('pf-foto-file').addEventListener('change', async (e) => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    try {
      fotoForm = await processarFoto(arquivo);
      $('pf-foto-previa').src = fotoForm;
      $('pf-foto-url').value = '';
      $('pf-foto-remover').classList.remove('oculto');
      toast('Foto pronta: recortada em quadrado e comprimida.');
    } catch (err) { toast('Não consegui ler essa imagem. Tente outra foto.'); }
    e.target.value = '';
  });
  $('pf-foto-remover').addEventListener('click', () => {
    fotoForm = ''; $('pf-foto-previa').src = FOTO_PADRAO;
    $('pf-foto-remover').classList.add('oculto');
  });
  $('btn-nova-categoria').addEventListener('click', async () => {
    const nome = $('nova-categoria').value.trim();
    if (!nome) { toast('Digite o nome da categoria.'); return; }
    const criada = await garantirCategoria(nome);
    $('nova-categoria').value = '';
    renderCategoriasPainel(); preencherCategoriasForm(criada); renderChips();
    toast('Categoria pronta: ' + criada);
  });
  $('config-form').addEventListener('submit', salvarConfig);
  $('btn-restaurar').addEventListener('click', async () => {
    if (!(await confirmarAcao('Restaurar a demonstração? Produtos, pedidos e configurações de exemplo voltam ao início.', 'Restaurar'))) return;
    estado = seedDemo(); carrinho = [];
    salvarDemo(); salvarCarrinho(); atualizarContador();
    aplicarConfig(); renderChips(); renderGrade(); renderPainel(); limparFormProduto();
    toast('Demonstração restaurada.');
  });
  const tel = $('ck-telefone');
  tel.addEventListener('input', () => {
    let d = tel.value.replace(/\D/g, '').slice(0, 11);
    if (d.length > 6) d = '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    else if (d.length > 2) d = '(' + d.slice(0, 2) + ') ' + d.slice(2);
    tel.value = d;
  });
}

async function iniciar() {
  carregarDemo();
  ligarEventos();
  limparFormProduto();
  aplicarConfig(); renderChips(); atualizarContador();
  if (demo()) {
    renderGrade();
  } else {
    carregandoCatalogo = true;
    mostrarSkeleton(true);
    try {
      await carregarReal();
      carregandoCatalogo = false;
      mostrarSkeleton(false);
      aplicarConfig(); renderChips(); renderGrade(); preencherCategoriasForm(estado.categorias[0]);
    } catch (e) {
      carregandoCatalogo = false;
      mostrarSkeleton(false);
      $('grade').innerHTML = '';
      $('vitrine-vazia').textContent = 'Não consegui carregar o catálogo agora. Confira a conexão e recarregue a página.';
      $('vitrine-vazia').classList.remove('oculto');
      toast('Não consegui carregar o catálogo da planilha agora.');
    }
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
document.addEventListener('DOMContentLoaded', iniciar);
