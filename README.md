<p align="center">
  <img src="assets/kit-presente.jpg" alt="Projeto Catálogo Online — MRL Marques" width="340">
</p>

# 🛍️ Projeto Catálogo Online — Pedidos pelo WhatsApp

![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-f5c518)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-no%20ar-0a0a0c)
![Google Sheets](https://img.shields.io/badge/banco-Google%20Sheets-34a853)
![Apps Script](https://img.shields.io/badge/ponte-Apps%20Script-4285f4)

> **Sistemas sob medida para a sua empresa.**

🔗 **Catálogo (vitrine pública):** https://mrlmarques.github.io/mrl-catalogo/ *(link entra no ar após a publicação no GitHub Pages)*

👀 **Demonstração:** enquanto a planilha não é ligada, o próprio link abre como demonstração completa, com loja e produtos fictícios salvos só no navegador do visitante — dá para testar vitrine, carrinho, pedido e painel sem senha.

## Visão geral

O **Projeto Catálogo Online** é a vitrine digital da loja: o cliente abre o link (Instagram, WhatsApp, QR code no balcão), vê os produtos com foto e preço, monta o pedido e envia tudo pronto pelo WhatsApp da loja. Sem aplicativo para baixar e sem comissão de marketplace.

Serve para lojas de variedades, roupas, cosméticos, pet shops, papelarias e qualquer varejo que vende pelo WhatsApp e quer parar de mandar foto e preço um por um na conversa.

## Demonstração e modo real

O projeto tem dois modos, trocados por uma única configuração (`URL_PLANILHA` no topo do `js/app.js`):

- **Demonstração** (padrão ao publicar): loja fictícia de variedades com 12 produtos de exemplo, painel aberto sem senha e selo "DEMONSTRAÇÃO". Produtos, categorias, pedidos e configurações ficam isolados no navegador de quem visita (`localStorage`) — nada é compartilhado nem enviado para servidor. Botão **Restaurar demonstração** volta tudo ao início.
- **Real** (com a URL da planilha configurada): produtos, categorias e configurações vêm da planilha Google da loja; o painel exige a senha guardada na propriedade `SENHA_CATALOGO` do Apps Script; cada pedido é salvo na planilha antes de abrir o WhatsApp — se a planilha estiver inacessível no momento, o pedido ainda vai pelo WhatsApp para a loja não perder a venda.

## Funcionalidades

**Para o cliente da loja**

- **Vitrine** — produtos com foto, preço, preço promocional com selo de desconto e destaques
- **Categorias e busca** — filtro por categoria, aba de promoções e busca pelo nome
- **Detalhe do produto** — foto maior, descrição, variações (cor, tamanho etc.) e quantidade
- **Carrinho** — adicionar, alterar quantidade e remover, com subtotal sempre visível
- **Checkout** — nome, WhatsApp com máscara, entrega ou retirada, endereço, pagamento em Pix, cartão ou dinheiro com campo de troco
- **Taxa de entrega** aplicada automaticamente no pedido
- **Enviar pedido pelo WhatsApp** — prévia da mensagem formatada e abertura da conversa da loja com o pedido pronto

**Para a loja (painel com senha)**

- **Resumo** — pedidos e valor do dia, pedidos novos, produtos ativos e mais pedidos
- **Pedidos** — lista com filtro e troca de status: Novo, Confirmado, Em separação, Saiu para entrega, Concluído e Cancelado
- **Produtos** — cadastrar, editar, pausar e excluir; preço promocional, variações, destaque e ativo/inativo
- **Foto do produto** — botão "Enviar foto do aparelho" com prévia: a foto é recortada em quadrado (ideal 800×800 px) e comprimida automaticamente, ou informe uma URL de imagem
- **Categorias** — criar categoria nova direto no cadastro do produto ou na área "Categorias da loja"; ao excluir, os produtos dela vão para "Outros", sem apagar nenhum produto
- **Configurações** — nome da loja, WhatsApp, taxa de entrega, horário e endereço de retirada
- **PWA instalável** — funciona no celular como aplicativo, com campos que não disparam zoom no iPhone

## Como funciona o fluxo

1. O cliente abre o link do catálogo e navega pelas categorias ou busca o produto.
2. Toca no produto, escolhe variação e quantidade e adiciona ao carrinho.
3. No checkout, informa nome, entrega ou retirada, endereço e forma de pagamento.
4. Confere a prévia e toca em **Enviar pedido pelo WhatsApp** — a mensagem chega formatada no WhatsApp da loja.
5. No modo real, o pedido também fica salvo na planilha e aparece no painel com status **Novo**.
6. A loja confirma pelo WhatsApp e acompanha o pedido no painel até **Concluído**.

## Arquitetura

```mermaid
flowchart LR
  Cliente[Cliente da loja] -->|abre o link| PWA[PWA no GitHub Pages]
  PWA -->|vitrine, carrinho e checkout| Cliente
  PWA -->|registra o pedido| Script[Apps Script]
  Script --> Planilha[(Google Sheets)]
  PWA -->|mensagem formatada| WhatsApp[WhatsApp da loja]
  Loja[Painel da loja com senha] -->|produtos, categorias, pedidos| Script
```

- **PWA no GitHub Pages** — vitrine, carrinho, checkout e painel em um único link.
- **Google Sheets como banco de dados**, com o **Apps Script** como ponte (`apps-script/Codigo.gs`).
- **Senha do painel só nas Propriedades do script** (`SENHA_CATALOGO`), nunca no código do site.
- **Preços recalculados na planilha** ao registrar o pedido: o valor que vale é o do cadastro, não o do navegador.
- Para cliente pagante, a planilha e o script ficam **na conta Google do próprio cliente**.

## Abas da planilha

| Aba | Conteúdo |
| --- | --- |
| `Produtos` | ID, Nome, Categoria, Preco, PrecoPromocional, Descricao, Variacoes, Foto, Destaque, Ativo, CriadoEm |
| `Categorias` | ID, Nome |
| `Pedidos` | ID, Numero, Cliente, Telefone, Entrega, Endereco, Pagamento, Troco, Subtotal, TaxaEntrega, Total, Status, CriadoEm |
| `ItensPedido` | ID, PedidoId, ProdutoId, ProdutoNome, Variacao, Quantidade, PrecoUnitario, Subtotal |
| `Configuracoes` | Chave, Valor (nomeLoja, whatsapp, taxaEntrega, horario, endereco) |

A coluna **Foto** guarda só o link da imagem. A foto enviada pelo painel (recortada em quadrado e comprimida pelo site) é salva pelo script numa pasta do Google Drive chamada **"MRL Catálogo — Fotos"**, compartilhada como "qualquer pessoa com o link pode ver", e a célula recebe apenas a URL curta — nada de texto gigante deformando a planilha. URL de imagem colada manualmente também funciona. Não apague a pasta nem os arquivos dela, senão as fotos somem da vitrine. Ao atualizar para esta versão, execute `prepararPlanilha()` uma vez: o Google pode pedir autorização do Drive, e a execução migra automaticamente fotos antigas que ainda estejam dentro das células para a pasta.

## Instalação para um cliente

1. Na conta Google **do cliente**, crie a planilha (ex.: "Banco de Dados do Catálogo — Nome da Loja").
2. Abra **Extensões > Apps Script**, apague o conteúdo e cole o arquivo `apps-script/Codigo.gs` inteiro.
3. Salve e execute a função `prepararPlanilha()` uma vez, autorizando quando o Google pedir. Ela cria as abas, as categorias, os produtos de exemplo e as configurações iniciais.
4. Em **Configurações do projeto > Propriedades do script**, crie a propriedade `SENHA_CATALOGO` com a senha do painel da loja.
5. Clique em **Implantar > Nova implantação > App da web**: *Executar como: Eu* e *Quem pode acessar: Qualquer pessoa*.
6. Copie a URL terminada em `/exec` e cole em `URL_PLANILHA`, no topo do `js/app.js`.
7. Publique o site (GitHub Pages) e ajuste nome, WhatsApp, taxa e produtos pelo próprio painel.

**Atualizações do script:** cole o código novo, salve e implante como **nova versão da implantação existente** — a URL `/exec` continua a mesma. Só execute `prepararPlanilha()` de novo se surgirem abas ou colunas novas.

## Personalização

- **Nome, WhatsApp, taxa, horário e endereço** — direto no painel, em Configurações.
- **Produtos e categorias** — pelo painel, sem tocar em código.
- **Identidade visual** — tema MRL Marques (preto, amarelo, circuitos e elemento hexagonal); cores e fontes ficam no topo do `index.html`, nas variáveis `--bg`, `--dourado` e `--mono`.
- **Foto dos produtos de exemplo** — arquivos em `assets/`; troque pelos produtos reais da loja pelo painel.

## Limites honestos

- O envio usa o WhatsApp comum: o cliente confirma o envio na tela do WhatsApp. Envio automático exige a API oficial paga.
- Pagamento online dentro do catálogo fica fora desta versão; o pagamento é combinado no WhatsApp.
- Fotos enviadas pelo painel vão para a pasta "MRL Catálogo — Fotos" no Google Drive da conta da loja e ficam públicas para quem tem o link (necessário para a vitrine exibir); a planilha guarda só o link.

## Estrutura do projeto

```
mrl-catalogo/
├── index.html          vitrine, checkout e painel
├── js/app.js           lógica da demonstração e do modo real
├── manifest.json       instalação como aplicativo (PWA)
├── sw.js               cache versionado para abrir rápido e offline
├── icon.svg            ícone do aplicativo
├── assets/             fotos dos produtos de exemplo
└── apps-script/
    └── Codigo.gs       ponte com a planilha Google
```

---

**MRL Marques** — Sistemas sob medida para a sua empresa: agendamento, gerenciamento, orçamentos, catálogos e automações.

📲 WhatsApp: **(12) 99142-1077**
