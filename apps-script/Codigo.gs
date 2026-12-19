/**
 * Projeto Catálogo Online — ponte entre o PWA e a planilha Google (banco de dados)
 * MRL Marques — Sistemas sob medida para a sua empresa
 *
 * COMO IMPLANTAR (uma vez só):
 * 1. Crie uma planilha Google nova (ex.: "MRL Marques — Banco de Dados do Catálogo").
 * 2. Na planilha, abra Extensões > Apps Script, apague o conteúdo e cole este arquivo inteiro.
 * 3. Salve e execute a função prepararPlanilha() uma vez (autorize quando o Google pedir).
 * 4. Em Configurações do projeto > Propriedades do script, crie a propriedade
 *    SENHA_CATALOGO com a senha do painel da loja. A senha NUNCA fica no código.
 * 5. Clique em Implantar > Nova implantação > App da web:
 *    - Executar como: Eu
 *    - Quem pode acessar: Qualquer pessoa
 * 6. Copie a URL terminada em /exec e configure em URL_PLANILHA no topo do js/app.js.
 *
 * ATUALIZAÇÕES FUTURAS: cole o código novo, salve e implante como NOVA VERSÃO
 * da implantação existente (a URL /exec continua a mesma). Só rode
 * prepararPlanilha() de novo se surgirem abas/colunas novas — ou nesta
 * atualização das fotos (ver abaixo), para migrar as fotos antigas.
 *
 * Para um cliente pagante, a planilha e este script devem ficar na conta
 * Google do próprio cliente.
 *
 * FOTOS: a foto enviada pelo painel NÃO fica mais dentro da célula (antes o
 * texto da imagem deixava a célula e a linha gigantes). Agora o script salva
 * o arquivo numa pasta do Google Drive chamada "MRL Catálogo — Fotos",
 * compartilha como "qualquer pessoa com o link pode ver" (necessário para a
 * vitrine mostrar a foto) e grava na coluna Foto só o link curto da imagem.
 * URL de imagem colada manualmente continua funcionando como está.
 * Não apague a pasta nem os arquivos dela, senão as fotos somem da vitrine.
 * Ao rodar prepararPlanilha() depois desta atualização, o Google pode pedir
 * uma autorização nova, do Drive — é só aceitar. Essa mesma execução migra
 * automaticamente as fotos antigas que ainda estejam dentro das células
 * para a pasta do Drive, deixando só o link na planilha.
 */

var ABAS = {
  Produtos: ['ID', 'Nome', 'Categoria', 'Preco', 'PrecoPromocional', 'Descricao',
    'Variacoes', 'Foto', 'Destaque', 'Ativo', 'CriadoEm'],
  Categorias: ['ID', 'Nome'],
  Pedidos: ['ID', 'Numero', 'Cliente', 'Telefone', 'Entrega', 'Endereco', 'Pagamento',
    'Troco', 'Subtotal', 'TaxaEntrega', 'Total', 'Status', 'CriadoEm'],
  ItensPedido: ['ID', 'PedidoId', 'ProdutoId', 'ProdutoNome', 'Variacao',
    'Quantidade', 'PrecoUnitario', 'Subtotal'],
  Configuracoes: ['Chave', 'Valor']
};

var CATEGORIAS_INICIAIS = ['Eletrônicos', 'Casa', 'Acessórios', 'Presentes'];
var CONFIG_INICIAL = {
  nomeLoja: 'Projeto Catálogo Online',
  whatsapp: '5512991421077',
  taxaEntrega: 7,
  horario: 'Seg a Sáb, 8h às 18h',
  endereco: 'Rua das Flores, 123 — Centro'
};
var PRODUTOS_INICIAIS = [
  ['Fone Bluetooth com estojo', 'Eletrônicos', 119.9, 89.9, 'Fone sem fio com estojo de carga, microfone e até 20h de bateria.', 'Preto, Branco', 'assets/fone.jpg', 'Sim'],
  ['Caixa de som portátil', 'Eletrônicos', 159.9, 0, 'Som potente, Bluetooth e bateria recarregável para o dia todo.', 'Preto, Azul', 'assets/caixa-som.jpg', 'Não'],
  ['Relógio digital esportivo', 'Eletrônicos', 99.9, 79.9, 'Cronômetro, alarme e resistência à água para o treino.', 'Preto, Verde', 'assets/relogio.jpg', 'Não'],
  ['Garrafa térmica 750ml', 'Casa', 59.9, 0, 'Mantém a bebida gelada por até 24h. Aço inox, sem vazar.', 'Preto, Prata, Rosa', 'assets/garrafa.jpg', 'Sim'],
  ['Luminária LED de mesa', 'Casa', 84.9, 69.9, 'Três intensidades de luz e braço articulado.', '', 'assets/luminaria.jpg', 'Não'],
  ['Organizador de mesa', 'Casa', 44.9, 0, 'Compartimentos para canetas, celular e miudezas.', 'Branco, Preto', 'assets/organizador.jpg', 'Não'],
  ['Caneca de cerâmica 350ml', 'Casa', 34.9, 0, 'Cerâmica esmaltada, pode ir ao micro-ondas.', 'Branco, Amarelo', 'assets/caneca.jpg', 'Não'],
  ['Vela aromática', 'Presentes', 39.9, 29.9, 'Fragrância suave de baunilha, queima por até 30h.', 'Baunilha, Lavanda', 'assets/vela.jpg', 'Não'],
  ['Kit presente especial', 'Presentes', 129.9, 99.9, 'Caixa presenteável com caneca, vela e cartão.', '', 'assets/kit-presente.jpg', 'Sim'],
  ['Mochila urbana impermeável', 'Acessórios', 189.9, 0, 'Bolso para notebook de 15", tecido impermeável e alças reforçadas.', 'Preto, Cinza', 'assets/mochila.jpg', 'Não'],
  ['Óculos de sol UV400', 'Acessórios', 79.9, 59.9, 'Proteção UV400 e armação leve.', 'Preto, Marrom', 'assets/oculos.jpg', 'Não'],
  ['Carteira de couro', 'Acessórios', 69.9, 0, 'Couro legítimo com porta-cartões e bolso para cédulas.', 'Marrom, Preto', 'assets/carteira.jpg', 'Não']
];
var STATUS_VALIDOS = ['Novo', 'Confirmado', 'Em separação', 'Saiu para entrega', 'Concluído', 'Cancelado'];
var PASTA_FOTOS = 'MRL Catálogo — Fotos';
// Teto do texto da foto enviada (data URL): ~1 milhão de caracteres ≈ 750 KB
// de imagem. O site já recorta em quadrado e comprime bem abaixo disso.
var LIMITE_FOTO = 1000000;

// ---------- preparação da planilha ----------
function prepararPlanilha() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(ABAS).forEach(function (nome) {
    var aba = ss.getSheetByName(nome) || ss.insertSheet(nome);
    var cabecalhos = ABAS[nome];
    var atuais = aba.getLastColumn() > 0
      ? aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0]
      : [];
    cabecalhos.forEach(function (cab, i) {
      if (atuais[i] !== cab) aba.getRange(1, i + 1).setValue(cab);
    });
    aba.getRange(1, 1, 1, cabecalhos.length)
      .setBackground('#171200').setFontColor('#f5c518').setFontWeight('bold');
    aba.setFrozenRows(1);
    // Na aba Produtos nada de autoResize: ele alargava a coluna Foto até
    // caber o texto gigante da imagem. Larguras fixas em formatarProdutos_().
    if (nome !== 'Produtos') aba.autoResizeColumns(1, cabecalhos.length);
  });

  var categorias = ss.getSheetByName('Categorias');
  if (categorias.getLastRow() < 2) {
    CATEGORIAS_INICIAIS.forEach(function (nome, i) {
      categorias.appendRow(['cat-' + (i + 1), nome]);
    });
  }
  var produtos = ss.getSheetByName('Produtos');
  if (produtos.getLastRow() < 2) {
    PRODUTOS_INICIAIS.forEach(function (p, i) {
      produtos.appendRow(['prod-' + (i + 1), p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], 'Sim', hoje_()]);
    });
  }
  var config = ss.getSheetByName('Configuracoes');
  if (config.getLastRow() < 2) {
    Object.keys(CONFIG_INICIAL).forEach(function (chave) {
      config.appendRow([chave, CONFIG_INICIAL[chave]]);
    });
  }
  ['Página1', 'Sheet1', 'Planilha1'].forEach(function (nome) {
    var aba = ss.getSheetByName(nome);
    if (aba && aba.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(aba);
  });
  var migradas = migrarFotosAntigas_(produtos);
  formatarProdutos_(produtos);
  return 'Planilha preparada: ' + Object.keys(ABAS).join(', ') +
    '. Fotos migradas para o Drive: ' + migradas + '.';
}

// Larguras fixas e quebra de texto da aba Produtos, para a planilha ficar
// legível mesmo com link de foto e descrição longa.
function formatarProdutos_(aba) {
  var larguras = {
    ID: 130, Nome: 200, Categoria: 130, Preco: 90, PrecoPromocional: 130,
    Descricao: 240, Variacoes: 160, Foto: 140, Destaque: 90, Ativo: 70,
    CriadoEm: 110
  };
  ABAS.Produtos.forEach(function (cab, i) {
    if (larguras[cab]) aba.setColumnWidth(i + 1, larguras[cab]);
  });
  aba.setRowHeights(1, 1, 21);
  if (aba.getLastRow() < 2) return;
  var linhas = aba.getLastRow() - 1;
  aba.setRowHeights(2, linhas, 21); // altura padrão: nenhuma linha gigante
  aba.getRange(2, 1, linhas, ABAS.Produtos.length).setVerticalAlignment('middle');
  ['Nome', 'Descricao', 'Variacoes'].forEach(function (cab) {
    aba.getRange(2, ABAS.Produtos.indexOf(cab) + 1, linhas, 1)
      .setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP);
  });
  // Foto: CLIP corta o link na largura da coluna, sem vazar nem alargar.
  aba.getRange(2, ABAS.Produtos.indexOf('Foto') + 1, linhas, 1)
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
}

// Fotos antigas gravadas como texto (data URL) dentro da célula viram
// arquivo na pasta do Drive + link curto na célula.
function migrarFotosAntigas_(aba) {
  if (aba.getLastRow() < 2) return 0;
  var colFoto = ABAS.Produtos.indexOf('Foto') + 1;
  var colNome = ABAS.Produtos.indexOf('Nome') + 1;
  var linhas = aba.getLastRow() - 1;
  var fotos = aba.getRange(2, colFoto, linhas, 1).getValues();
  var nomes = aba.getRange(2, colNome, linhas, 1).getValues();
  var migradas = 0;
  fotos.forEach(function (linha, i) {
    var foto = String(linha[0] || '');
    if (foto.indexOf('data:image') !== 0) return;
    try {
      var url = salvarFotoDrive_(foto, nomes[i][0]);
      if (url) {
        aba.getRange(i + 2, colFoto).setValue(url);
        migradas++;
      }
    } catch (err) { /* foto ilegível: deixa como está, sem travar o resto */ }
  });
  return migradas;
}

// ---------- utilidades ----------
function aba_(nome) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
}
function lerAba_(nome) {
  var aba = aba_(nome);
  if (!aba || aba.getLastRow() < 2) return [];
  var valores = aba.getDataRange().getValues();
  var cab = valores[0];
  return valores.slice(1).filter(function (linha) { return linha[0] !== ''; }).map(function (linha) {
    var obj = {};
    cab.forEach(function (c, i) { obj[c] = linha[i]; });
    return obj;
  });
}
function linhaDoId_(nome, id) {
  var aba = aba_(nome);
  if (!aba || aba.getLastRow() < 2) return -1;
  var ids = aba.getRange(2, 1, aba.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}
function gravarLinha_(nome, valores) {
  var aba = aba_(nome);
  var linha = linhaDoId_(nome, valores[0]);
  if (linha > 0) aba.getRange(linha, 1, 1, valores.length).setValues([valores]);
  else aba.appendRow(valores);
}
function excluirPorId_(nome, id) {
  var linha = linhaDoId_(nome, id);
  if (linha > 0) aba_(nome).deleteRow(linha);
}
function hoje_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
function dataISO_(valor) {
  if (!valor) return '';
  if (valor instanceof Date) {
    return Utilities.formatDate(valor, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(valor).slice(0, 10);
}
function numero_(valor) {
  var n = Number(valor);
  return isNaN(n) ? 0 : n;
}
function sim_(valor) {
  var v = String(valor == null ? '' : valor).toLowerCase();
  return v === 'sim' || v === 'true' || v === '1';
}
function novoId_(prefixo) {
  return prefixo + '-' + new Date().getTime() + '-' + Math.floor(Math.random() * 100000);
}
function resposta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function senhaConfere_(chave) {
  var senha = PropertiesService.getScriptProperties().getProperty('SENHA_CATALOGO');
  if (!senha) return 'senha_nao_configurada';
  return String(chave || '') === senha ? '' : 'senha_incorreta';
}
function semAcento_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// ---------- montagem dos objetos ----------
function lerConfig_() {
  var config = {};
  Object.keys(CONFIG_INICIAL).forEach(function (chave) { config[chave] = CONFIG_INICIAL[chave]; });
  lerAba_('Configuracoes').forEach(function (linha) {
    if (linha.Chave) config[linha.Chave] = linha.Valor;
  });
  config.taxaEntrega = numero_(config.taxaEntrega);
  config.whatsapp = String(config.whatsapp || '');
  return config;
}
function montarProduto_(p) {
  return {
    id: String(p.ID), nome: p.Nome, categoria: p.Categoria,
    preco: numero_(p.Preco), precoPromo: numero_(p.PrecoPromocional),
    descricao: p.Descricao || '', variacoes: p.Variacoes || '', foto: p.Foto || '',
    destaque: sim_(p.Destaque), ativo: String(p.Ativo).toLowerCase() !== 'não' &&
      String(p.Ativo).toLowerCase() !== 'nao' && p.Ativo !== false
  };
}
function montarPedidos_() {
  var itens = lerAba_('ItensPedido');
  return lerAba_('Pedidos').map(function (p) {
    return {
      id: String(p.ID), numero: numero_(p.Numero), cliente: p.Cliente,
      telefone: String(p.Telefone || ''), entrega: p.Entrega, endereco: p.Endereco || '',
      pagamento: p.Pagamento, troco: numero_(p.Troco), subtotal: numero_(p.Subtotal),
      taxa: numero_(p.TaxaEntrega), total: numero_(p.Total), status: p.Status,
      criadoEm: dataISO_(p.CriadoEm),
      itens: itens.filter(function (i) { return String(i.PedidoId) === String(p.ID); }).map(function (i) {
        return {
          produtoId: String(i.ProdutoId), nome: i.ProdutoNome, variacao: i.Variacao || '',
          qtd: numero_(i.Quantidade), preco: numero_(i.PrecoUnitario)
        };
      })
    };
  }).sort(function (a, b) { return b.numero - a.numero; });
}
function dadosPublicos_() {
  return {
    ok: true,
    config: lerConfig_(),
    categorias: lerAba_('Categorias').map(function (c) { return c.Nome; }),
    produtos: lerAba_('Produtos').map(montarProduto_).filter(function (p) { return p.ativo; })
  };
}
function dadosPainel_() {
  var dados = dadosPublicos_();
  dados.produtos = lerAba_('Produtos').map(montarProduto_);
  dados.pedidos = montarPedidos_();
  return dados;
}

// ---------- fotos no Drive ----------
// A célula Foto guarda só o link. Foto enviada (data URL) vira arquivo na
// pasta do Drive; URL http(s) ou caminho de asset passa intacto.
function pastaFotos_() {
  var pastas = DriveApp.getFoldersByName(PASTA_FOTOS);
  while (pastas.hasNext()) {
    var pasta = pastas.next();
    if (!pasta.isTrashed()) return pasta;
  }
  return DriveApp.createFolder(PASTA_FOTOS);
}
function salvarFotoDrive_(dataUrl, nomeProduto) {
  var partes = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(dataUrl);
  if (!partes) return '';
  var mime = partes[1].toLowerCase();
  var extensoes = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
    'image/gif': 'gif', 'image/svg+xml': 'svg'
  };
  var base = semAcento_(nomeProduto).replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 40) || 'produto';
  var nomeArquivo = base + '-' + new Date().getTime() + '.' + (extensoes[mime] || 'jpg');
  var blob = Utilities.newBlob(Utilities.base64Decode(partes[2]), mime, nomeArquivo);
  var arquivo = pastaFotos_().createFile(blob);
  arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  // thumbnail carrega direto em <img> e já vem redimensionada (w1000).
  return 'https://drive.google.com/thumbnail?id=' + arquivo.getId() + '&sz=w1000';
}
function resolverFoto_(foto, nomeProduto) {
  if (foto.indexOf('data:') !== 0) return foto; // URL/caminho: como está
  if (foto.indexOf('data:image') !== 0) return null; // data: que não é imagem
  if (foto.length > LIMITE_FOTO) return null;
  return salvarFotoDrive_(foto, nomeProduto) || null;
}

// ---------- gravações do painel ----------
function salvarProduto_(produto) {
  if (!produto || !produto.nome) return 'produto_invalido';
  var fotoBruta = String(produto.foto || '');
  if (fotoBruta.length > LIMITE_FOTO) return 'foto_muito_grande';
  var foto;
  try {
    foto = resolverFoto_(fotoBruta, produto.nome);
  } catch (err) {
    return 'foto_invalida';
  }
  if (foto === null) return 'foto_invalida';
  var id = produto.id || novoId_('prod');
  var existente = lerAba_('Produtos').filter(function (p) { return String(p.ID) === String(id); })[0];
  gravarLinha_('Produtos', [
    id, produto.nome, produto.categoria || 'Outros',
    numero_(produto.preco), numero_(produto.precoPromo),
    produto.descricao || '', produto.variacoes || '', foto,
    produto.destaque ? 'Sim' : 'Não', produto.ativo === false ? 'Não' : 'Sim',
    existente ? dataISO_(existente.CriadoEm) : hoje_()
  ]);
  garantirCategoria_(produto.categoria);
  return '';
}
function garantirCategoria_(nome) {
  var limpo = String(nome || '').trim();
  if (!limpo) return '';
  var existente = lerAba_('Categorias').filter(function (c) {
    return semAcento_(c.Nome) === semAcento_(limpo);
  })[0];
  if (existente) return existente.Nome;
  aba_('Categorias').appendRow([novoId_('cat'), limpo]);
  return limpo;
}
function excluirCategoria_(nome) {
  garantirCategoria_('Outros');
  var aba = aba_('Categorias');
  var linhas = lerAba_('Categorias');
  linhas.forEach(function (c) {
    if (semAcento_(c.Nome) === semAcento_(nome)) excluirPorId_('Categorias', c.ID);
  });
  // produtos da categoria excluída vão para "Outros", sem apagar produto
  var produtos = aba_('Produtos');
  if (produtos.getLastRow() >= 2) {
    var valores = produtos.getRange(2, 3, produtos.getLastRow() - 1, 1).getValues();
    valores.forEach(function (linha, i) {
      if (semAcento_(linha[0]) === semAcento_(nome)) produtos.getRange(i + 2, 3).setValue('Outros');
    });
  }
  return '';
}
function salvarConfig_(config) {
  if (!config) return 'config_invalida';
  var aba = aba_('Configuracoes');
  Object.keys(CONFIG_INICIAL).forEach(function (chave) {
    if (config[chave] === undefined) return;
    var linha = -1;
    if (aba.getLastRow() >= 2) {
      var chaves = aba.getRange(2, 1, aba.getLastRow() - 1, 1).getValues();
      for (var i = 0; i < chaves.length; i++) {
        if (String(chaves[i][0]) === chave) { linha = i + 2; break; }
      }
    }
    if (linha > 0) aba.getRange(linha, 2).setValue(config[chave]);
    else aba.appendRow([chave, config[chave]]);
  });
  return '';
}
function atualizarStatusPedido_(id, status) {
  if (STATUS_VALIDOS.indexOf(status) < 0) return 'status_invalido';
  var linha = linhaDoId_('Pedidos', id);
  if (linha < 0) return 'pedido_nao_encontrado';
  var colStatus = ABAS.Pedidos.indexOf('Status') + 1;
  aba_('Pedidos').getRange(linha, colStatus).setValue(status);
  return '';
}

// ---------- pedido público (sem senha) ----------
function registrarPedido_(pedido) {
  if (!pedido || !pedido.cliente || !pedido.itens || !pedido.itens.length) return { erro: 'pedido_invalido' };
  var config = lerConfig_();
  var catalogo = {};
  lerAba_('Produtos').map(montarProduto_).forEach(function (p) { catalogo[p.id] = p; });

  var itens = [];
  var subtotal = 0;
  for (var i = 0; i < pedido.itens.length; i++) {
    var item = pedido.itens[i];
    var produto = catalogo[item.produtoId];
    var qtd = Math.floor(numero_(item.qtd));
    if (!produto || !produto.ativo || qtd < 1 || qtd > 99) return { erro: 'item_invalido' };
    // preço sempre recalculado pela planilha, nunca pelo navegador
    var preco = (produto.precoPromo > 0 && produto.precoPromo < produto.preco)
      ? produto.precoPromo : produto.preco;
    subtotal += qtd * preco;
    itens.push({
      produtoId: produto.id, nome: produto.nome,
      variacao: String(item.variacao || '').slice(0, 60), qtd: qtd, preco: preco
    });
  }
  var entrega = pedido.entrega === 'Retirada' ? 'Retirada' : 'Entrega';
  if (entrega === 'Entrega' && !String(pedido.endereco || '').trim()) return { erro: 'endereco_obrigatorio' };
  var taxa = entrega === 'Entrega' ? config.taxaEntrega : 0;

  var numero = 1001;
  lerAba_('Pedidos').forEach(function (p) { numero = Math.max(numero, numero_(p.Numero) + 1); });
  var id = novoId_('ped');
  aba_('Pedidos').appendRow([
    id, numero, String(pedido.cliente).slice(0, 60), String(pedido.telefone || '').slice(0, 20),
    entrega, String(pedido.endereco || '').slice(0, 160),
    ['Pix', 'Cartão', 'Dinheiro'].indexOf(pedido.pagamento) >= 0 ? pedido.pagamento : 'Pix',
    numero_(pedido.troco), subtotal, taxa, subtotal + taxa, 'Novo', hoje_()
  ]);
  itens.forEach(function (item) {
    aba_('ItensPedido').appendRow([
      novoId_('item'), id, item.produtoId, item.nome, item.variacao,
      item.qtd, item.preco, item.qtd * item.preco
    ]);
  });
  return { ok: true, numero: numero, total: subtotal + taxa };
}

// ---------- entrada HTTP ----------
function doGet(e) {
  var acao = (e && e.parameter && e.parameter.acao) || '';
  if (acao === 'dados') return resposta_(dadosPublicos_());
  if (acao === 'painel') {
    var erro = senhaConfere_(e.parameter.chave);
    if (erro) return resposta_({ ok: false, erro: erro });
    return resposta_(dadosPainel_());
  }
  return resposta_({ ok: true, servico: 'mrl-catalogo' });
}

function doPost(e) {
  var corpo = {};
  try { corpo = JSON.parse(e.postData.contents || '{}'); } catch (err) { corpo = {}; }
  var trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    if (corpo.acao === 'registrarPedido') {
      var resultado = registrarPedido_(corpo.pedido);
      return resposta_(resultado.erro ? { ok: false, erro: resultado.erro } : resultado);
    }
    var erroSenha = senhaConfere_(corpo.chave);
    if (erroSenha) return resposta_({ ok: false, erro: erroSenha });
    var erro = '';
    if (corpo.acao === 'salvarProduto') erro = salvarProduto_(corpo.produto);
    else if (corpo.acao === 'excluirProduto') excluirPorId_('Produtos', corpo.id);
    else if (corpo.acao === 'salvarCategoria') garantirCategoria_(corpo.nome);
    else if (corpo.acao === 'excluirCategoria') erro = excluirCategoria_(corpo.nome);
    else if (corpo.acao === 'salvarConfig') erro = salvarConfig_(corpo.config);
    else if (corpo.acao === 'atualizarStatusPedido') erro = atualizarStatusPedido_(corpo.id, corpo.status);
    else erro = 'acao_desconhecida';
    return resposta_(erro ? { ok: false, erro: erro } : { ok: true });
  } finally {
    trava.releaseLock();
  }
}
