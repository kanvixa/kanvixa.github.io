/* Invoice vs purchase order check: the list of checked invoices and, for each one, the invoice and the purchase order side by side.
   Sample data and ready-made results only; no network calls. */
(() => {
  'use strict';
  if (!window.Hub) return;

  const P = (pt, en) => ({ pt, en });
  const PP = f => ({ pt: f('pt'), en: f('en') });
  const r2 = v => Math.round(v * 100) / 100;
  const soma = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const dig = s => String(s == null ? '' : s).replace(/\D/g, '');
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pad = (v, n) => String(v).padStart(n, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2);
  const diaDe = (d, n) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
  const H = 36e5;
  const VISITANTE = P('Visitante (demonstração)', 'Visitor (demo)');
  let db = null, A, ui, h, t, fmt, E, raiz, abasEl, TAB;

  /* ---------- dados fictícios (DEMO CO.), com os resultados das conferências já prontos ---------- */
  const cnpj = (n, fil = 1) => '00.000.' + pad(n, 3) + '/' + pad(fil, 4) + '-' + pad((n * 3 + fil * 7) % 97, 2);
  const FORN = Object.fromEntries([
    ['F-0001', 'DEMO CO. · UN-02', 'PR', 0, 2], ['F-0101', 'Metalúrgica Exemplo Ltda', 'PR', 101], ['F-0102', 'Química Demo S.A.', 'SP', 102],
    ['F-0103', 'Gases Industriais Exemplo', 'PR', 103], ['F-0104', 'Embalagens Fictícias Ltda', 'PR', 104], ['F-0105', 'Fornecedor A Ltda', 'PR', 105],
    ['F-0106', 'Usinagem Modelo Ltda', 'SC', 106], ['F-0107', 'Máquinas Demo Ltda', 'SP', 107], ['F-0108', 'Parafusos Amostra Ltda', 'PR', 108],
    ['F-0109', 'Elétrica Modelo Ltda', 'RS', 109], ['F-0110', 'Ferramentas Exemplo S.A.', 'SP', 110], ['F-0111', 'Rolamentos Fictícios Ltda', 'SP', 111],
  ].map(([cod, nome, uf, n, fil]) => [cod, { cod, nome, uf, cnpj: cnpj(n, fil) }]));
  const UNS = { 'UN-01': cnpj(0, 1), 'UN-02': cnpj(0, 2), 'UN-03': cnpj(0, 3) };
  const TRANSP = cnpj(201, 1), TRANSP_FILIAL = cnpj(201, 4);   // a transportadora da OC e outra filial dela
  const UF = { PR: '41', SP: '35', SC: '42', RS: '43' };
  /* material: [descrição no cadastro, NCM, unidade da OC, preço da OC, IPI %, código do fornecedor, descrição no XML] */
  const MAT = {
    'MP-1001': [P('Chapa de aço 3 mm', 'Steel sheet 3 mm'), '7208.51.00', 'KG', 6.4, 0, 'AC-3020', 'CHAPA ACO LAMINADA 3,00MM'],
    'MP-1002': [P('Barra redonda de aço', 'Round steel bar'), '7214.20.00', 'KG', 7.1, 0, 'BR-1045', 'BARRA REDONDA ACO 1045'],
    'MP-1004': [P('Tubo de aço quadrado 40 x 40', 'Square steel tube 40 x 40'), '7306.61.00', 'M', 19.6, 0, 'TQ-4040', 'TUBO QUADRADO 40X40X2'],
    'MP-2001': [P('Tinta em pó', 'Powder coating'), '3208.90.10', 'KG', 38.5, 5, 'TP-220', 'TINTA PO POLIESTER PRETA'],
    'MP-2002': [P('Desengraxante', 'Degreaser'), '3402.90.39', 'L', 14.2, 0, 'DG-020', 'DESENGRAXANTE ALCALINO BD 20L'],
    'MP-2004': [P('Primer epóxi', 'Epoxy primer'), '3208.90.29', 'L', 46.9, 5, 'PE-900', 'PRIMER EPOXI CINZA'],
    'MP-3001': [P('Argônio industrial', 'Industrial argon'), '2804.21.00', 'M3', 19.8, 0, 'GA-01', 'ARGONIO INDUSTRIAL CILINDRO'],
    'MP-3002': [P('Oxigênio industrial', 'Industrial oxygen'), '2804.40.00', 'M3', 9.6, 0, 'GO-01', 'OXIGENIO INDUSTRIAL CILINDRO'],
    'EM-4001': [P('Caixa de papelão', 'Cardboard box'), '4819.10.00', 'UN', 3.9, 0, 'CX-60', 'CAIXA PAPELAO 60X40X40'],
    'EM-4002': [P('Filme stretch', 'Stretch film'), '3920.10.99', 'KG', 12.4, 0, 'FS-25', 'FILME STRETCH 25 MICRAS'],
    'UC-5001': [P('Luva de proteção', 'Safety gloves'), '6116.10.00', 'PAR', 8.7, 0, 'LV-10', 'LUVA NITRILICA T9'],
    'UC-5003': [P('Capacete de segurança', 'Safety helmet'), '6506.10.00', 'UN', 24.9, 0, 'CP-02', 'CAPACETE ABA FRONTAL'],
    'MP-6001': [P('Eixo usinado sob medida', 'Custom machined shaft'), '8483.10.90', 'UN', 184, 5, 'EX-77', 'EIXO USINADO DES 0412'],
    'MP-6002': [P('Bucha de bronze', 'Bronze bushing'), '8483.30.20', 'UN', 46.5, 5, 'BB-30', 'BUCHA BRONZE 30X40'],
    'MN-7001': [P('Kit de reparo do compressor', 'Compressor repair kit'), '8414.90.39', 'UN', 1260, 5, 'KR-15', 'KIT REPARO COMPRESSOR 15HP'],
    'MN-7002': [P('Válvula de alívio', 'Relief valve'), '8481.40.00', 'UN', 389, 5, 'VA-12', 'VALVULA ALIVIO 1/2'],
    'MP-8001': [P('Parafuso sextavado', 'Hex bolt'), '7318.15.00', 'CEN', 21.4, 5, 'PS-08', 'PARAFUSO SEXT M8X30'],
    'MP-8002': [P('Porca sextavada', 'Hex nut'), '7318.16.00', 'CEN', 9.8, 5, 'PC-08', 'PORCA SEXT M8'],
    'MN-9001': [P('Disjuntor tripolar', 'Three-pole breaker'), '8536.20.00', 'UN', 96, 5, 'DJ-32', 'DISJUNTOR TRIPOLAR 32A'],
    'MN-9002': [P('Cabo elétrico flexível', 'Flexible power cable'), '8544.49.00', 'M', 5.2, 5, 'CB-25', 'CABO FLEXIVEL 2,5MM'],
    'UC-1101': [P('Broca de aço rápido', 'High-speed steel drill'), '8207.50.11', 'UN', 28.9, 5, 'BC-10', 'BROCA HSS 10MM'],
    'UC-1102': [P('Disco de corte', 'Cutting disc'), '6804.22.11', 'UN', 6.4, 5, 'DC-45', 'DISCO CORTE 4.1/2'],
    'UC-9900': [P('Ferramentas diversas para manutenção', 'Assorted maintenance tools'), '8207.90.00', 'UN', 400, 5, '', ''],
    'MP-1201': [P('Rolamento de esferas', 'Ball bearing'), '8482.10.10', 'UN', 57.3, 5, 'RL-62', 'ROLAMENTO 6205 2RS'],
    'MP-1202': [P('Retentor de borracha', 'Rubber seal'), '4016.93.00', 'UN', 12.9, 5, 'RT-40', 'RETENTOR 40X52X7'],
  };
  /* notas: d e h = emissão (dias a partir de hoje e hora); e2 = dias depois da emissão em que a nota entrou no ERP (2ª conferência);
     divergência pronta: [campo, item, valor na nota, valor na OC, diferença, gravidade, tipo do valor, unidade, ignorada pela regra de exceção] */
  const NOTAS = [
    { nf: 31488, f: 'F-0101', un: 'UN-01', d: -24, h: '08:10', oc: 7781, e2: 1, itens: [['MP-1001', 1200], ['MP-1002', 300]] },
    { nf: 31492, f: 'F-0104', un: 'UN-02', d: -22, h: '10:25', oc: 7783, e2: 1, itens: [['EM-4001', 2500, { un: 'PC', eqv: 1 }], ['EM-4002', 180]] },
    { nf: 31495, f: 'F-0108', un: 'UN-01', d: -20, h: '14:02', oc: 7786, trat: 'EM_TRATATIVA', itens: [['MP-8001', 120, { pedido: 100 }], ['MP-8002', 80]],
      divs: [['quantidade', 1, 120, 100, 20, 'ERRO', 'num', 'CEN']],
      hist: [['EM_TRATATIVA', 'Lucas Andrade', -19, '10:05', P('Comprador consultado: o fornecedor enviou 20 CEN a mais. Aguardando a devolução do excedente ou a ampliação da OC.', 'Buyer consulted: the supplier shipped 20 CEN too many. Waiting for the excess to be returned or for the PO to be raised.')]] },
    { nf: 31501, f: 'F-0102', un: 'UN-01', d: -18, h: '09:40', oc: 7788, e2: 2, itens: [['MP-2002', 10, { un: 'BD', fator: 20, crit: 'DEPARA' }], ['MP-2004', 40]] },
    { nf: 31503, f: 'F-0103', un: 'UN-03', d: -17, h: '07:55', oc: 7790, prazo: -3, e2: 1, itens: [['MP-3001', 140], ['MP-3002', 220]], divs: [['prazo', null, null, null, 3, 'AVISO', 'data']] },
    { nf: 31506, f: 'F-0106', un: 'UN-02', d: -15, h: '11:18', oc: 7792, e2: 2, itens: [['MP-6001', 12], ['MP-6002', 40, { ncm: '8483.30.90' }]], divs: [['ncm', 2, '8483.30.90', '8483.30.20', null, 'ERRO']] },
    { nf: 31509, f: 'F-0111', un: 'UN-01', d: -14, h: '13:30', oc: 7794, e2: 1, itens: [['MP-1201', 200, { ncm: '8482.10.90' }], ['MP-1202', 300]], divs: [['ncm', 1, '8482.10.90', '8482.10.10', null, 'ERRO', 'txt', '', 1]] },
    { nf: 31512, f: 'F-0105', un: 'UN-02', d: -12, h: '15:05', oc: null, itens: [['UC-5001', 90], ['UC-5003', 12]] },
    { nf: 31514, f: 'F-0109', un: 'UN-01', d: -11, h: '10:02', oc: 7797, cond: '28', notaCond: '28/56', frete: { mod: 0, v: 180 }, e2: 2, trat: 'RESOLVIDA',
      itens: [['MN-9001', 30], ['MN-9002', 400, { pedido: 600 }]], divs: [['frete', null, 180, 0, 180, 'ERRO', 'moeda', ''], ['parcelas', null, 2, 1, 1, 'AVISO', 'parc']],
      hist: [['RESOLVIDA', 'Carla Menezes', -8, '16:20', P('Fornecedor emitiu nota de crédito do frete. Condição de 28 e 56 dias confirmada pelo comprador.', 'The supplier issued a credit note for the freight. The 28 and 56-day terms were confirmed by the buyer.')],
        ['EM_TRATATIVA', 'Carla Menezes', -10, '09:12', P('Frete não negociado na OC. Fornecedor e comprador contatados.', 'Freight not negotiated on the PO. Supplier and buyer contacted.')]] },
    { nf: 31516, f: 'F-0110', un: 'UN-03', d: -10, h: '16:40', oc: 7799, cancelada: 1, itens: [['UC-1101', 20], ['UC-1102', 50]] },
    { nf: 31518, f: 'F-0001', un: 'UN-01', d: -9, h: '08:30', oc: null, fora: 'transf', itens: [['MP-1001', 400, { cfop: '5152' }]] },
    { nf: 31520, f: 'F-0106', un: 'UN-02', d: -8, h: '09:12', oc: null, fora: 'retorno', itens: [['MP-6001', 6, { cfop: '6902' }]] },
    { nf: 31522, f: 'F-0101', un: 'UN-01', d: -7, h: '10:48', oc: 7802, e2: 2, itens: [['MP-1002', 640, { preco: 7.35 }], ['MP-1004', 120]],
      divs: [['preco', 1, 7.35, 7.1, 0.25, 'ERRO', 'moeda', 'KG']], alt: [[1, 'preco', 7.35]], divs2: [] },
    { nf: 31525, f: 'F-0104', un: 'UN-02', d: -6, h: '14:20', oc: 7804, e2: 1, itens: [['EM-4001', 2000, { pedido: 5000, crit: 'PRECO' }]] },
    { nf: 31527, f: 'F-0107', un: 'UN-03', d: -5, h: '11:05', oc: 7806, itens: [['MN-7001', 1], ['MN-7002', 2, { semPar: 1 }]], divs: [['item', 2, null, P('Sem item correspondente', 'No matching item'), null, 'ERRO']] },
    { nf: 31530, f: 'F-0110', un: 'UN-01', d: -4, h: '09:35', oc: 7808, generica: 'UC-9900', e2: 1, itens: [['UC-1101', 6], ['UC-1102', 30]] },
    { nf: 31533, f: 'F-0102', un: 'UN-01', d: -3, h: '13:10', oc: 7810, itens: [['MP-2001', 60, { ipi: 6.5 }], ['MP-2004', 20]], divs: [['ipi', 1, 6.5, 5, 1.5, 'ERRO', 'pct']] },
    { nf: 31535, f: 'F-0105', un: 'UN-02', d: -2, h: '08:45', oc: null, xPed: 'PV-88213', itens: [['UC-5001', 60]] },
    { nf: 31538, f: 'F-0111', un: 'UN-01', d: -2, h: '15:50', oc: 7812, itens: [['MP-1201', 120, { pedido: 300, crit: 'DESCRICAO' }]] },
    { nf: 31540, f: 'F-0103', un: 'UN-03', d: -1, h: '07:20', oc: null, itens: [['MP-3001', 80]] },
    { nf: 31542, f: 'F-0109', un: 'UN-01', d: -1, h: '10:30', oc: 7814, itens: [['MN-9002', 400], ['MN-9001', 10]],
      ciclo: { alt: [[1, 'qtd', 300]], divs: [['quantidade', 1, 400, 300, 100, 'ERRO', 'num', 'M']] } },
    { nf: 31544, f: 'F-0101', un: 'UN-01', d: -1, h: '14:05', oc: 7816, prazo: 6, transp: TRANSP_FILIAL,
      itens: [['MP-1001', 820, { pedido: 1500, saldo: 1000 }], ['MP-1002', 300, { preco: 7.35 }], ['MP-1004', 60, { un: 'MT', eqv: 1 }]],
      divs: [['preco', 2, 7.35, 7.1, 0.25, 'ERRO', 'moeda', 'KG']] },
  ];
  /* o XML que chega no primeiro ciclo da demonstração */
  const CHEGADA = { nf: 31546, f: 'F-0108', un: 'UN-02', oc: 7818, conf: 2, itens: [['MP-8001', 50, { preco: 21.43 }], ['MP-8002', 50]],
    divs: [['preco', 1, 21.43, 21.4, 0.03, 'ERRO', 'moeda', 'CEN']] };
  const EXC1 = { id: 1, motivo: P('Cadastro do material com o NCM antigo; a nota usa o NCM vigente. Correção do cadastro solicitada.', 'Material record with the old NCM; the invoice uses the current NCM. Record fix requested.') };

  /* ---------- rótulos ---------- */
  const SIT = {
    CONFORME: [P('Conforme', 'Matched'), 'ok'],
    DIVERGENTE: [P('Divergente', 'Mismatched'), 'erro'],
    SEM_OC: [P('Sem OC', 'No PO'), 'alerta'],
    OC_ALTERADA: [P('OC alterada após a emissão', 'PO changed after issue'), 'neutro', 'var(--ph-cor-violeta)'],
    CANCELADA: [P('Cancelada', 'Canceled'), 'neutro'],
    FORA_ESCOPO: [P('Fora do escopo', 'Out of scope'), 'neutro'],
  };
  const TRAT = { PENDENTE: [P('Pendente', 'Pending'), 'alerta'], EM_TRATATIVA: [P('Em tratativa', 'In progress'), 'info'], RESOLVIDA: [P('Resolvida', 'Resolved'), 'ok'] };
  const COM_TRAT = ['DIVERGENTE', 'SEM_OC', 'OC_ALTERADA'];
  const GRUPO = { PEDIDO: P('Pedido e fornecedor', 'Order and supplier'), COMERCIAL: P('Comercial', 'Commercial'), FISCAL: P('Fiscal', 'Tax'), PAGAMENTO: P('Pagamento', 'Payment'), FRETE: P('Frete', 'Freight') };
  /* campo da divergência: [rótulo, linha da tabela, grupo] */
  const CAMPO = {
    item: [P('Item', 'Item'), 'produto', 'PEDIDO'], ncm: [P('NCM', 'NCM'), 'ncm', 'FISCAL'], ipi: [P('Alíquota de IPI', 'IPI rate'), 'ipi', 'FISCAL'],
    quantidade: [P('Quantidade', 'Quantity'), 'quantidade', 'COMERCIAL'], preco: [P('Preço unitário', 'Unit price'), 'preco', 'COMERCIAL'],
    frete: [P('Valor do frete', 'Freight amount'), 'frete', 'FRETE'], parcelas: [P('Parcelas', 'Installments'), 'pagamento', 'PAGAMENTO'],
    prazo: [P('Prazo de entrega', 'Delivery date'), 'prazo', 'PEDIDO'], ocalterada: [P('OC alterada após a emissão da nota', 'PO changed after the invoice was issued'), 'oc', 'PEDIDO'],
  };
  /* regra aplicada e o que fazer, por campo */
  const REGRA = {
    item: [P('Item da nota sem item correspondente na OC: todo item faturado deve constar na OC.', 'Invoice item with no matching PO item: every item invoiced must be on the PO.'),
      P('Solicitar ao comprador a inclusão do item na OC ou registrar a justificativa na tratativa.', 'Ask the buyer to add the item to the PO or record the reason in the follow-up.')],
    ncm: [P('O NCM da nota deve ser igual ao NCM do material na OC.', 'The invoice NCM must equal the material NCM on the PO.'),
      P('Confirmar a classificação com o fiscal; se a nota estiver errada, solicitar carta de correção ou reemissão ao fornecedor; se o cadastro estiver errado, solicitar a correção do material.', 'Confirm the classification with the tax team; if the invoice is wrong, ask the supplier for a correction letter or a new invoice; if the record is wrong, ask for the material to be fixed.')],
    ipi: [P('A alíquota de IPI da nota deve ser igual à prevista na OC.', 'The invoice IPI rate must equal the rate on the PO.'),
      P('Confirmar a alíquota com o fiscal; solicitar ao fornecedor a correção da nota ou ao comprador a revisão da OC.', 'Confirm the rate with the tax team; ask the supplier to fix the invoice or the buyer to review the PO.')],
    quantidade: [P('Quantidade acima da pedida na OC: a quantidade faturada não pode exceder a quantidade acordada.', 'Quantity above the PO order: the quantity invoiced cannot exceed the quantity agreed.'),
      P('Solicitar ao comprador a ampliação da OC ou ao fornecedor a devolução do excedente antes da entrada.', 'Ask the buyer to raise the PO or the supplier to take back the excess before the receipt.')],
    preco: [P('O preço unitário faturado deve ser igual ao preço acordado na OC.', 'The unit price invoiced must equal the price agreed on the PO.'),
      P('Solicitar ao fornecedor nota de complemento ou devolução, ou ao comprador a revisão da OC antes da entrada.', 'Ask the supplier for a supplementary invoice or a return, or ask the buyer to review the PO before the receipt.')],
    frete: [P('Frete cobrado na nota sem previsão na OC.', 'Freight charged on the invoice with no provision on the PO.'),
      P('Confirmar com o comprador se o frete foi negociado; caso contrário, solicitar ao fornecedor a reemissão sem frete ou nota de crédito.', 'Confirm with the buyer whether the freight was negotiated; if not, ask the supplier for a new invoice without freight or a credit note.')],
    parcelas: [P('O número de parcelas da nota deve corresponder à condição de pagamento da OC; prevalece a condição da nota.', 'The number of installments on the invoice must match the PO payment terms; the invoice terms prevail.'),
      P('Confirmar com o comprador a condição negociada e, se divergente, solicitar ao fornecedor a correção das duplicatas.', 'Confirm the negotiated terms with the buyer and, if they differ, ask the supplier to fix the installments.')],
    prazo: [P('A nota foi emitida após o prazo de entrega previsto na OC.', 'The invoice was issued after the delivery date on the PO.'),
      P('Informar o comprador sobre o atraso; não impede a entrada da nota.', 'Let the buyer know about the delay; it does not block the receipt.')],
    ocalterada: [P('A OC usada na conferência da emissão deve permanecer igual até a entrada da nota no ERP.', 'The PO used in the check at issue must stay the same until the invoice is received in the ERP.'),
      P('Verificar com o Compras o motivo da alteração da OC e confirmar se a nota continua de acordo com o pedido vigente.', 'Check with Purchasing why the PO changed and confirm the invoice still matches the current order.')],
  };
  const CRIT = {
    XPED: P('Par pelo item do pedido informado no XML, conferido pelo preço', 'Paired by the order item informed in the XML, confirmed by the price'),
    DEPARA: P('Par pelo histórico de lançamentos do fornecedor', 'Paired by the posting history of the supplier'),
    PRECO: P('Par pelo preço igual ao da OC', 'Paired by a price equal to the PO price'),
    DESCRICAO: P('Par pela descrição do produto', 'Paired by the product description'),
    SOMA: P('Conferido pela soma na linha genérica da OC', 'Checked by the sum on the generic PO line'),
  };
  const MOD_FRETE = { 0: P('Por conta do emitente (CIF)', 'Paid by the issuer (CIF)'), 1: P('Por conta do destinatário (FOB)', 'Paid by the recipient (FOB)'), 9: P('Sem frete', 'No freight') };
  const SIT_OC = { aberta: P('Em aberto', 'Open'), encerrada: P('Encerrada', 'Closed') };
  const NAT = { venda: P('Venda de mercadoria', 'Sale of goods'), transf: P('Transferência de mercadoria entre filiais', 'Goods transfer between branches'), retorno: P('Retorno de industrialização', 'Return from contract manufacturing') };
  const FORA = {
    transf: P('Fora do escopo: transferência entre filiais (CFOP 5152), operação sem OC por natureza.', 'Out of scope: transfer between branches (CFOP 5152), an operation with no PO by nature.'),
    retorno: P('Fora do escopo: retorno de industrialização (CFOP 6902), operação sem OC por natureza.', 'Out of scope: return from contract manufacturing (CFOP 6902), an operation with no PO by nature.'),
  };

  /* ---------- montagem das notas a partir das especificações ---------- */
  const cfopEntrada = c => ({ 5: '1', 6: '2', 7: '3' }[c[0]] || '1') + c.slice(1);
  const chaveDe = (f, em, nf) => UF[f.uf] + pad(em.getFullYear() % 100, 2) + pad(em.getMonth() + 1, 2) + dig(f.cnpj) + '55001' + pad(nf, 9) + '1' + pad(nf * 7919 % 1e8, 8) + nf % 10;
  const totais = o => { o.totMerc = r2(soma(o.itens, i => i.qtd * i.preco)); o.totOc = r2(o.totMerc + soma(o.itens, i => r2(i.qtd * i.preco * i.ipi / 100)) + o.frete); return o; };
  function div(n, [chave, item, vn, vo, dif, grav, k, u, ign]) {
    const it = item && n.itens.find(x => x.n === item), par = item && n.pares.find(x => x.n === item);
    if (chave === 'prazo') { vn = n.em; vo = n.ocs[0].prazo; }
    if (chave === 'item') vn = it.cProd + ' - ' + it.xProd + ' (' + it.qtd + ' ' + it.un + ')';
    return { chave, item: item || null, oc: n.ocs.length ? n.ocs[0].cod : null, seq: par ? par.seq : null, vn, vo, dif: dif == null ? null : dif, grav, k: k || 'txt', u: u || '', ign: !!ign };
  }
  function montarNota(s, emissao) {
    const f = FORN[s.f], inter = f.uf !== 'PR', icms = inter ? 12 : 18, em = emissao || A.data(s.d, s.h);
    const itens = [], ocItens = [], pares = [];
    s.itens.forEach(([mat, qtd, o = {}], i) => {
      const m = MAT[mat], fator = o.fator || 1, n = i + 1, ligado = !!s.oc && !o.semPar;
      const it = { n, mat, cProd: m[5], xProd: m[6], ncm: o.ncm || m[1], cfop: o.cfop || (inter ? '6' : '5') + (/^(UC|MN)/.test(mat) ? '102' : '101'), un: o.un || m[2], qtd,
        preco: o.preco != null ? o.preco : r2(m[3] * fator), ipi: o.ipi != null ? o.ipi : m[4], icms, xPed: s.oc ? String(s.oc) : s.xPed || null, nItemPed: null };
      it.vProd = r2(it.qtd * it.preco); it.vIpi = r2(it.vProd * it.ipi / 100); it.vIcms = r2(it.vProd * icms / 100);
      itens.push(it);
      if (!ligado) { pares.push({ n, seq: null, crit: 'SEM' }); return; }
      if (s.generica) { pares.push({ n, seq: 1, crit: 'SOMA' }); return; }
      const ped = o.pedido || qtd * fator, seq = ocItens.length + 1;
      if ((o.crit || 'XPED') === 'XPED') it.nItemPed = seq;   // o item do pedido só vem no XML quando o par é por ele
      ocItens.push({ seq, mat, descr: m[0], ncm: m[1], un: m[2], qtd: ped, saldo: o.saldo != null ? o.saldo : ped, preco: m[3], ipi: m[4], icms, cfop: cfopEntrada(it.cfop) });
      pares.push({ n, seq, crit: o.crit || 'XPED', fator: o.fator || null, eqv: !!o.eqv });
    });
    if (s.generica) { const g = MAT[s.generica]; ocItens.push({ seq: 1, mat: s.generica, descr: g[0], ncm: g[1], un: g[2], qtd: 1, saldo: 1, preco: g[3], ipi: g[4], icms, cfop: cfopEntrada(itens[0].cfop) }); }
    const vProd = r2(soma(itens, x => x.vProd)), vIpi = r2(soma(itens, x => x.vIpi)), vIcms = r2(soma(itens, x => x.vIcms));
    const vFrete = s.frete ? s.frete.v : 0, modFrete = s.frete ? s.frete.mod : 1, vNf = r2(vProd + vIpi + vFrete);
    const prazos = (s.notaCond || s.cond || '28').split('/').map(Number), parte = r2(vNf / prazos.length);
    const dups = prazos.map((dd, k) => ({ n: pad(k + 1, 3), venc: diaDe(em, dd), v: k < prazos.length - 1 ? parte : r2(vNf - parte * (prazos.length - 1)) }));
    const oc = s.oc ? totais({ cod: s.oc, sit: 'aberta', cond: s.cond || '28', tipo: modFrete === 0 ? 'CIF' : 'FOB', frete: 0, transp: TRANSP, prazo: diaDe(em, s.prazo != null ? s.prazo : 7), itens: ocItens }) : null;
    const n = { id: s.nf, nf: s.nf, serie: 1, un: s.un, f, em, chave: chaveDe(f, em, s.nf), nat: NAT[s.fora || 'venda'], itens, pares, vProd, vIpi, vIcms, vFrete, modFrete, vNf, dups,
      transp: s.transp || TRANSP, ocs: oc ? [oc] : [], fora: s.fora ? FORA[s.fora] : null, cancelada: !!s.cancelada, trat: s.trat || 'PENDENTE',
      hist: (s.hist || []).map(([st, quem, d, hh, texto]) => ({ st, quem, dt: A.data(d, hh), texto })), ciclo: s.ciclo || null, conf: [], dtEntrada: null };
    const mk = l => (l || []).map(d => div(n, d));
    n.conf.push({ num: 1, dt: new Date(em.getTime() + (s.conf || 3) * H), ocs: n.ocs, base: mk(s.divs) });
    if (s.e2) segunda(n, new Date(diaDe(em, s.e2).getTime() + 10 * H), s.alt, s.alt ? mk(s.divs2) : null);
    situar(n);
    return n;
  }
  /* 2ª conferência (entrada no ERP): com a OC do momento; se ela mudou desde a emissão, a nota fica como OC alterada */
  function segunda(n, dt, alt, divs2) {
    const antes = n.ocs[0];
    let ocs = n.ocs, base = n.conf[0].base, mud = [];
    if (alt) {
      const o = { ...antes, itens: antes.itens.map(i => ({ ...i })) };
      alt.forEach(([seq, campo, v]) => {
        const i = o.itens.find(x => x.seq === seq), velho = antes.itens.find(x => x.seq === seq)[campo];
        if (campo === 'qtd') i.saldo = Math.min(i.saldo, v);
        i[campo] = v;
        mud.push({ onde: PP(l => (l === 'pt' ? 'Seq. ' : 'Line ') + seq), campo: campo === 'qtd' ? CAMPO.quantidade[0] : CAMPO.preco[0], antes: velho, depois: v, k: campo === 'qtd' ? 'num' : 'moeda' });
      });
      totais(o);
      mud.push({ onde: P('Capa', 'Header'), campo: P('Total da OC', 'PO total'), antes: antes.totOc, depois: o.totOc, k: 'moeda' });
      ocs = [o];
      const lista = PP(l => mud.map(m => m.campo[l] + ' (' + m.onde[l] + ')').join('; '));
      base = divs2.concat([{ chave: 'ocalterada', item: null, oc: antes.cod, seq: null, vn: P('OC na emissão: ' + antes.cod, 'PO at issue: ' + antes.cod),
        vo: PP(l => (l === 'pt' ? 'Campos alterados: ' : 'Changed fields: ') + lista[l]), dif: null, grav: 'AVISO', k: 'txt', u: '', ign: false }]);
    }
    n.conf.push({ num: 2, dt, ocs, base, alterada: !!alt, mud });
    n.dtEntrada = new Date(dt.getTime() - 6e5);
  }
  /* situação de cada conferência a partir das divergências prontas: com erro, divergente; sem OC, sem OC */
  function situar(n) {
    n.conf.forEach(c => {
      c.divs = c.base.filter(d => !d.ign); c.ign = c.base.filter(d => d.ign).map(d => ({ ...d, ex: EXC1 }));
      c.sit = !c.ocs.length ? 'SEM_OC' : c.alterada ? 'OC_ALTERADA' : c.divs.some(d => d.grav === 'ERRO') ? 'DIVERGENTE' : 'CONFORME';
    });
    n.sit = n.fora ? 'FORA_ESCOPO' : n.cancelada ? 'CANCELADA' : n.conf[n.conf.length - 1].alterada ? 'OC_ALTERADA' : n.conf[0].sit;
  }
  function semear() {
    db = { notas: [], chegou: false, ultimoCiclo: new Date(Date.now() - 40 * 6e4), ultimaMsg: P('Ciclo concluído sem novidades.', 'Cycle finished with nothing new.') };
    NOTAS.forEach(s => db.notas.push(montarNota(s)));
  }

  /* ---------- estilo: um bloco (#vno-css), todo seletor preso a .vno, só tokens --ph-* e nenhuma regra por tema ---------- */
  const ROT = 'font:700 11px/1.4 var(--ph-font-mono);text-transform:var(--ph-rotulo-case);letter-spacing:max(.06em,var(--ph-rotulo-tracking));font-stretch:var(--ph-rotulo-stretch)';
  const CSS = [
    '.vno{min-width:0;color:var(--ph-text)}.vno p{margin:0}.vno [hidden]{display:none!important}',
    '.vno .vno-demo{margin:0 0 14px;border:1px dashed var(--ph-border-soft);border-radius:var(--ph-raio);background:var(--ph-surface);font-size:13px;color:var(--ph-text-muted)}',
    '.vno .vno-demo summary{cursor:pointer;padding:8px 14px;display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;list-style:none;' + ROT + ';color:var(--ph-text-dim)}.vno .vno-demo summary::-webkit-details-marker{display:none}',
    '.vno .vno-demo .nota{font:400 12px/1.5 var(--ph-font);letter-spacing:0;text-transform:none;font-stretch:100%}.vno .vno-demo .corpo{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:2px 14px 10px}',
    '.vno .vno-sec{display:flex;align-items:flex-end;justify-content:space-between;gap:12px 16px;flex-wrap:wrap;margin-bottom:16px}.vno .vno-sec-tx{flex:1 1 26rem;min-width:0}',
    '.vno .vno-barra{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 12px;margin-bottom:12px}.vno .vno-barra>.ph-campo{flex:0 1 170px;min-width:140px}.vno .vno-busca.ph-busca{flex:1 1 260px;min-width:0}',
    '.vno .vno-cont{margin-left:auto;align-self:center;font:400 12px/1.5 var(--ph-font-mono);color:var(--ph-text-dim)}',
    '.vno .vno-pilha{display:flex;flex-direction:column;gap:14px;min-width:0}.vno .vno-linha{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;min-width:0}',
    '.vno .vno-link{background:none;border:0;padding:0;cursor:pointer;font:inherit;font-family:var(--ph-font-mono);font-weight:700;color:var(--ph-accent-light);text-align:left;text-decoration:underline;text-underline-offset:3px}',
    '.vno .vno-sub{display:block;font-size:12px;line-height:1.45;color:var(--ph-text-dim);white-space:normal}.vno .vno-sub-in{font-size:12px;font-weight:400;color:var(--ph-text-dim)}',
    '.vno .vno-num{font-family:var(--ph-font-mono);font-variant-numeric:tabular-nums}.vno .vno-forte{font-weight:650;color:var(--ph-text)}.vno .vno-erro{color:var(--ph-erro);font-weight:700}',
    '.vno .vno-cab-l1{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 16px;align-items:flex-start;margin-bottom:12px}.vno .vno-cab-tx{flex:1 1 24rem;min-width:0;display:grid;gap:4px}',
    '.vno .vno-chave{font:500 12px/1.5 var(--ph-font-mono);color:var(--ph-text-dim);overflow-wrap:anywhere}',
    '.vno .vno-confs{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 16px}.vno .vno-legenda{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
    '.vno .vno-exc{border:1px solid var(--ph-border);border-radius:var(--ph-raio);padding:8px 12px;background:var(--ph-surface);font-size:13px}.vno .vno-exc summary{cursor:pointer;font-weight:600}.vno .vno-exc ul{margin:8px 0 0;padding-left:18px;display:grid;gap:4px}',
    '.vno .vno-cmp-wrap{max-height:none;margin-bottom:12px}.vno .vno-cmp{min-width:640px}',
    '.vno .vno-cmp.ph-tabela tbody th{position:static;z-index:auto;width:190px;background:transparent;text-align:left;vertical-align:top;white-space:normal;font:600 12.5px/1.4 var(--ph-font);text-transform:none;letter-spacing:0;font-stretch:100%;color:var(--ph-text)}',
    '.vno .vno-cmp.ph-tabela tbody th>span{padding:9px 14px}.vno .vno-cmp td{white-space:pre-line;vertical-align:top}.vno .vno-cmp td.vno-res{white-space:normal}',
    '.vno .vno-cmp tr.is-erro>*{background:color-mix(in srgb,var(--ph-erro) 9%,var(--ph-card))}.vno .vno-cmp tr.is-aviso>*{background:color-mix(in srgb,var(--ph-alerta) 9%,var(--ph-card))}',
    '.vno .vno-divs{display:grid;gap:8px}.vno .vno-dv{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;padding:10px 12px;border:1px solid color-mix(in srgb,var(--tom) 40%,var(--ph-border));border-left:3px solid var(--tom);border-radius:var(--ph-raio);background:color-mix(in srgb,var(--tom) 6%,var(--ph-card))}',
    '.vno .vno-dv>.ph-ico{width:16px;height:16px;margin-top:2px;color:var(--tom)}.vno .vno-dv-c{display:grid;gap:4px;min-width:0;font-size:13px;line-height:1.5;color:var(--ph-text-2)}.vno .vno-dv-c em{font-style:normal;font-weight:650;color:var(--ph-text)}.vno .vno-dv-c>div:last-child{margin-top:2px}',
    '.vno .vno-vals{display:flex;flex-wrap:wrap;gap:4px 18px}.vno .vno-vals small{display:block;' + ROT + ';color:var(--ph-text-dim)}',
    '.vno .vno-ok{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ph-ok)}.vno .vno-ok .ph-ico{width:15px;height:15px}',
    '.vno .vno-it-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin-bottom:10px}.vno .vno-it-n{font:700 12px/1.4 var(--ph-font-mono);color:var(--ph-accent-light)}.vno .vno-it-d{flex:1 1 14rem;min-width:0;font-weight:650}',
    '.vno .vno-itens-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px}.vno .vno-hist{list-style:none;margin:0;padding:0;display:grid;gap:8px}',
    '@media (max-width:640px){.vno .vno-barra>.ph-campo{flex:1 1 100%}.vno .vno-cont{margin-left:0}}',
  ].join('\n');
  function injetarCss() {
    if (document.getElementById('vno-css')) return;
    const st = document.createElement('style');
    st.setAttribute('id', 'vno-css');
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- manual e tour ---------- */
  const MANUAL = {
    pt: {
      destaque: 'A Validação NF-e × OC confere cada nota fiscal de fornecedor contra a ordem de compra no primeiro lugar em que ela chega: assim que o XML aparece e de novo quando a nota entra no ERP. Preço, quantidade, totais, dados fiscais, pagamento, frete e prazo de entrega são comparados ao centavo, com a nota e o pedido lado a lado e a divergência logo abaixo de cada item.',
      oque: 'O desafio. Uma diferença entre a nota e o pedido precisa aparecer antes da entrada, quando ainda é simples acionar o comprador e o fornecedor, e cada divergência precisa dizer o que fazer.'
        + '\n\nO que o sistema faz. Cada NF-e de fornecedor é lida assim que o XML chega. O sistema identifica a ordem de compra pelo pedido informado na nota, liga cada item à linha certa do pedido, com equivalência e fator de unidade, e compara capa e itens ao centavo. A entrega parcial aparece como situação regular, com o saldo a receber. Na entrada da nota no ERP, a 2ª conferência usa o pedido daquele momento e mostra o que mudou desde a emissão. O administrador define tolerâncias e regras de exceção, e Reconferir notas aplica as regras atuais às notas já conferidas. O sistema só lê o ERP: a única gravação feita pela tela é a tratativa de cada nota, no hub.'
        + '\n\nNesta demonstração pública, a tela Notas funciona com dados fictícios, com a comparação lado a lado de cada nota; as outras telas ficam fora da demonstração.',
      finalidade: 'Levar a conferência da nota para antes da entrada: o comprador e o fornecedor são acionados cedo, com a regra aplicada e o que fazer escritos em cada divergência, e a nota chega à entrada já conferida.',
      alcance: [
        'Conferência na chegada do XML e de novo na entrada da nota no ERP, com o que mudou no pedido desde a emissão',
        'Comparação ao centavo de preço, quantidade, totais, NCM, CFOP, IPI, ICMS, ICMS-ST, condição de pagamento, frete, transportadora e prazo de entrega',
        'Cada item ligado à linha certa do pedido, com equivalência e fator de unidade',
        'Nota e pedido lado a lado, com a regra e o que fazer embaixo de cada divergência; entrega parcial como situação regular',
        'Tolerâncias e regras de exceção definidas pelo administrador, com registro de quem alterou',
        'Reconferir notas: as regras atuais aplicadas às notas já conferidas, sem consultar o ERP',
        'Somente leitura do ERP: a tratativa de cada nota fica registrada no hub',
      ],
      tecnologias: ['C# / .NET', 'SQL Server', 'Next.js / React', 'XML da NF-e'],
    },
    en: {
      destaque: 'Invoice × PO check compares every supplier invoice with the purchase order at the first place it arrives: as soon as the XML shows up and again when the invoice is received in the ERP. Price, quantity, totals, tax data, payment, freight and delivery date are compared to the cent, with the invoice and the order side by side and the mismatch right below each item.',
      oque: 'The challenge. A difference between the invoice and the order has to show up before the receipt, while it is still simple to reach the buyer and the supplier, and every mismatch has to say what to do.'
        + '\n\nWhat the system does. Every supplier e-invoice is read as soon as the XML arrives. The system identifies the purchase order from the order informed on the invoice, links each item to the right order line, with unit equivalence and conversion factors, and compares header and items to the cent. A partial delivery shows up as a regular situation, with the balance still to receive. When the invoice is received in the ERP, the 2nd check uses the order as it is at that moment and shows what changed since the invoice was issued. The administrator sets tolerances and exception rules, and Recheck invoices applies the current rules to the invoices already checked. The system only reads the ERP: the only record written from the screen is the follow-up of each invoice, in the hub.'
        + '\n\nIn this public demo, the Invoices screen works on fictitious data, with the side-by-side comparison of each invoice; the other screens are outside the demo.',
      finalidade: 'Move the invoice check to before the receipt: the buyer and the supplier are reached early, with the rule applied and what to do written on each mismatch, and the invoice reaches the receipt already checked.',
      alcance: [
        'Check on XML arrival and again when the invoice is received in the ERP, with what changed in the order since the invoice was issued',
        'Comparison to the cent of price, quantity, totals, tax codes, taxes, payment terms, freight, carrier and delivery date',
        'Each item linked to the right order line, with unit equivalence and conversion factors',
        'Invoice and order side by side, with the rule and what to do below each mismatch; partial delivery as a regular situation',
        'Tolerances and exception rules set by the administrator, with a record of who changed them',
        'Recheck invoices: the current rules applied to the invoices already checked, without querying the ERP',
        'Read-only access to the ERP: the follow-up of each invoice is recorded in the hub',
      ],
      tecnologias: ['C# / .NET', 'SQL Server', 'Next.js / React', 'E-invoice XML'],
    },
  };
  /* mini tour: só ganchos do módulo (.vno, data-aba-id, data-f), nada que dependa do idioma; termina no cartão fora da demonstração */
  const TOUR = [
    { alvo: '.vno [data-aba-id="notas"]', acao: 'clicar', titulo: P('Toda nota de fornecedor, conferida na chegada', 'Every supplier invoice, checked on arrival'),
      texto: P('Assim que o XML da nota chega, o sistema localiza a ordem de compra e compara as duas, campo a campo. Nada é lançado nem alterado no ERP: ele só lê.', 'As soon as the invoice XML arrives, the system finds the purchase order and compares both, field by field. Nothing is posted or changed in the ERP: it only reads.') },
    { alvo: '.vno .vno-lista', titulo: P('A situação de cada nota', 'The status of each invoice'),
      texto: P('Conforme, divergente, sem OC, OC alterada após a emissão, cancelada ou fora do escopo, com os erros, os avisos, a 2ª conferência e a tratativa de cada uma.', 'Matched, mismatched, no PO, PO changed after issue, canceled or out of scope, with the errors, warnings, 2nd check and follow-up of each one.') },
    { alvo: '.vno [data-f="nota-31544"]', acao: 'clicar', titulo: P('Abra uma nota', 'Open an invoice'),
      texto: P('A nota abre na própria tela, com o cabeçalho, as duas conferências e a tratativa.', 'The invoice opens on the same screen, with the header, both checks and the follow-up.') },
    { alvo: '.vno .vno-capa', titulo: P('Nota e pedido lado a lado, ao centavo', 'Invoice and order side by side, to the cent'),
      texto: P('Capa e itens na mesma tabela de quatro colunas, com a divergência logo abaixo de cada item, a regra aplicada e o que fazer. A entrega parcial aparece como situação regular.', 'Header and items in the same four-column table, with the mismatch right below each item, the rule applied and what to do. A partial delivery shows up as a regular situation.') },
    { alvo: '.vno [data-aba-id="config"]', acao: 'clicar', titulo: P('Tolerâncias e exceções do administrador', 'Tolerances and exceptions set by the administrator'),
      texto: P('O painel por situação, as tolerâncias, as regras de exceção e a reconferência das notas moram nas outras telas.', 'The dashboard by status, the tolerances, the exception rules and the recheck of the invoices live in the other screens.') },
    { alvo: '.vno .ph-fora', titulo: P('Fora desta demonstração', 'Outside this demo'),
      texto: P('A demonstração pública mostra a tela Notas.', 'The public demo shows the Invoices screen.') },
  ];

  Hub.registrar({
    id: 'validacao_nfe_oc',
    ordem: 3,
    grupo: P('Fiscal e financeiro', 'Tax and finance'),
    icone: 'shield-check',
    nome: P('Validação NF-e × OC', 'Invoice × PO check'),
    resumo: P('Confere cada nota de fornecedor contra a ordem de compra assim que o XML chega e de novo na entrada: preço, quantidade, totais, dados fiscais, pagamento e frete, ao centavo, com nota e pedido lado a lado.',
      'Checks every supplier invoice against the purchase order as soon as the XML arrives and again at receipt: price, quantity, totals, tax data, payment and freight, to the cent, with invoice and order side by side.'),
    manual: MANUAL,
    tour: TOUR,
    montar(el, api) {
      A = api; ui = api.ui; h = api.h; t = api.t; fmt = api.fmt; E = api.estado;
      if (!db) semear();
      injetarCss();
      TAB = ui.tabela({ busca: false, colunas: [], linhas: [] }).querySelector('table').className;   // classes da tabela do kit
      if (!E.per) E.per = { un: '', de: iso(A.data(-30)), ate: iso(A.data(0)) };
      if (!E.fl) E.fl = { trat: '', busca: '', sit: '' };
      raiz = h('div', { class: 'vno' });
      el.append(raiz);
      pintar();
    },
  });

  /* ---------- peças de tela (kit do hub) ---------- */
  const e = (tag, cls, ...f) => h(tag, cls ? { class: cls } : null, ...f);
  const focar = f => { if (!f) return; const x = raiz.querySelector('[data-f="' + f + '"]'); if (x) x.focus(); };
  const EQV = 'var(--ph-cor-teal)';
  const selo = (txt, tom, cor, titulo) => { const b = ui.badge(txt, tom); if (cor) b.style.setProperty('--tom', cor); if (titulo) b.setAttribute('title', t(titulo)); return b; };
  const igual = () => selo(P('Igual', 'Equal'), 'ok');
  const neutro = (txt, titulo) => selo(txt, 'neutro', null, titulo);
  const seloSit = s => selo(SIT[s][0], SIT[s][1], SIT[s][2]);
  const comTrat = n => COM_TRAT.includes(n.sit);
  const seloTrat = n => (comTrat(n) ? selo(TRAT[n.trat][0], TRAT[n.trat][1]) : neutro(P('Não se aplica', 'Not applicable')));
  const btn = (texto, aoClicar, o = {}) => { const b = ui.botao({ texto, aoClicar, icone: o.ic, tom: o.tom || 'secundario', tamanho: o.g ? null : 'p', titulo: o.titulo, classe: o.classe }); if (o.f) b.setAttribute('data-f', o.f); return b; };
  const S = (tipo, titulo, ms, estado) => ({ tipo, titulo, ms, estado });
  const moeda = v => fmt.moeda(v);
  const pc = v => fmt.pct(v, Number.isInteger(v) ? 0 : 1);
  const ultima = n => n.conf[n.conf.length - 1];
  const contar = n => { const d = ultima(n).divs, er = d.filter(x => x.grav === 'ERRO').length; return { e: er, a: d.length - er }; };
  const chaveFmt = c => c.replace(/(\d{4})(?=\d)/g, '$1 ');
  const condTxt = c => t(PP(l => c.split('/').join(l === 'pt' ? ' e ' : ' and ') + (l === 'pt' ? ' dias' : ' days')));
  const secao = (kicker, titulo, texto) => h('div', { class: 'vno-sec' }, h('div', { class: 'vno-sec-tx' }, e('p', 'ph-kicker', kicker), h('h2', { class: 'ph-h1' }, titulo), texto && e('p', 'ph-sub', texto)));
  const noPeriodo = n => { const p = E.per, d = iso(n.em); return (!p.un || n.un === p.un) && (!p.de || d >= p.de) && (!p.ate || d <= p.ate); };
  const linkNota = n => h('button', { type: 'button', class: 'vno-link', 'data-f': 'nota-' + n.nf, 'aria-label': n.nf + ' · ' + n.f.nome + ' · ' + t(SIT[n.sit][0]), onclick: () => abrirNota(n) }, String(n.nf));
  function fv(v, d) {
    if (v == null) return '-';
    if (v instanceof Date) return fmt.data(v);
    if (typeof v === 'object') return t(v);
    if (d.k === 'moeda') return moeda(v) + (d.u ? ' / ' + d.u : '');
    if (d.k === 'pct') return pc(v);
    if (d.k === 'num') return fmt.num(v, Number.isInteger(v) ? 0 : 2) + (d.u ? ' ' + d.u : '');
    if (d.k === 'parc') return t(PP(l => v + (l === 'pt' ? ' parcela(s)' : ' installment(s)')));
    return String(v);
  }
  const fdif = d => (d.k === 'moeda' ? moeda(d.dif) : fmt.num(d.dif, Number.isInteger(d.dif) ? 0 : 2));
  const clsMarca = m => (m ? (m.grav === 'ERRO' ? 'is-erro' : 'is-aviso') : null);
  const chipMarca = m => selo(m.dif != null ? (m.chave === 'prazo' ? PP(l => m.dif + (l === 'pt' ? ' dia(s) de atraso' : ' day(s) late')) : t(P('Diferença de ', 'Difference of ')) + fdif(m)) : m.grav === 'ERRO' ? P('Divergente', 'Mismatch') : P('Aviso', 'Warning'),
    m.grav === 'ERRO' ? 'erro' : 'alerta', null, PP(l => REGRA[m.chave][0][l] + ' ' + REGRA[m.chave][1][l]));
  const chipExc = x => neutro(P('Exceção aplicada', 'Exception applied'), PP(l => (l === 'pt' ? 'Divergência ignorada pela regra de exceção nº ' : 'Mismatch ignored by exception rule no. ') + x.ex.id + '. ' + t(x.ex.motivo)));
  /* o que fica fora da demonstração pública abre o cartão da casca */
  const foraModal = (titulo, aba) => ui.modal({ titulo, largura: 620, classe: 'vno', corpo: ui.foraDaDemo({ titulo: aba }) });

  /* ---------- casca: faixa da demonstração, abas e a última leitura ---------- */
  const AREAS = [['painel', P('Painel', 'Dashboard'), 'layout-dashboard'], ['notas', P('Notas', 'Invoices'), 'list'], ['config', P('Configuração', 'Settings'), 'settings'], ['ajuda', P('Ajuda', 'Help'), 'info']];
  function pintar(foco) {
    const abas = ui.abas({ chave: 'aba', inicial: 'notas', rotulo: P('Telas da Validação NF-e × OC', 'Invoice × PO check screens'),
      acoes: selo(t(P('Última leitura ', 'Last read ')) + fmt.dataHora(db.ultimoCiclo) + ' · ' + t(P('pasta de XML', 'XML folder')), 'ok'),
      abas: AREAS.map(([id, rotulo, icone]) => ({ id, rotulo, icone, montar: pn => (id !== 'notas' ? pn.append(ui.foraDaDemo({ titulo: rotulo })) : (E.nota != null && detalhe(pn)) || telaNotas(pn)) })),
      aoTrocar: () => { if (E.nota != null) { E.nota = null; abas.recarregar(); } } });
    abas.querySelector('.ph-abas-lista').classList.add('vno-nav');
    abasEl = abas;
    const faixa = h('details', { class: 'vno-demo', open: E.demoAberto !== false, ontoggle: ev => { E.demoAberto = !!ev.target.open; } },
      h('summary', null, A.icone('ferramenta'), h('span', null, P('Controles da demonstração', 'Demo controls')), e('span', 'nota', P('não fazem parte do produto', 'not part of the product'))),
      h('div', { class: 'corpo' }, btn(P('Rodar um ciclo da rotina', 'Run one routine cycle'), rodarCiclo, { ic: 'play', f: 'ciclo', titulo: P('Em produção a rotina roda sozinha a cada ciclo', 'In production the routine runs by itself at each cycle') }),
        e('span', 'vno-sub-in', t(P('Último ciclo: ', 'Last cycle: ')) + fmt.dataHora(db.ultimoCiclo) + ' · ' + t(db.ultimaMsg))));
    raiz.replaceChildren(faixa, abas);
    focar(foco);
  }
  function abrirNota(n) {
    Object.assign(E, { nota: n.id, conf: 1, soDiv: false });
    abasEl.recarregar();
    focar('voltar');
  }
  /* unidade e período pela data de emissão */
  function filtroPeriodo(aoMudar) {
    const p = E.per;
    const un = ui.select({ rotulo: P('Unidade', 'Unit'), valor: p.un, opcoes: [{ valor: '', texto: P('Todas as unidades', 'All units') }].concat(Object.keys(UNS).map(u => ({ valor: u, texto: u }))), aoMudar: v => { p.un = v; aoMudar(); } });
    un.input.setAttribute('data-f', 'f-un');
    const data = (rotulo, k) => { const c = ui.campo({ tipo: 'data', rotulo, valor: p[k] }); c.input.setAttribute('data-f', 'f-' + k); c.input.addEventListener('change', () => { p[k] = c.input.value; aoMudar(); }); return c; };
    return [un, data(P('Emissão de', 'Issued from'), 'de'), data(P('até', 'to'), 'ate')];
  }

  /* ---------- TELA PRINCIPAL · NOTAS: a lista ---------- */
  function telaNotas(pn) {
    const F = E.fl;
    const cont = e('span', 'vno-cont');
    const tab = ui.tabela({ rotulo: P('Notas fiscais conferidas', 'Checked invoices'), busca: false, alturaMax: '62vh', linhas: [], ordem: { coluna: 'em', dir: 'desc' },
      vazio: P('Nenhuma nota encontrada para os filtros selecionados.', 'No invoice found for the selected filters.'), colunas: [
        { id: 'nf', rotulo: P('Nota', 'Invoice'), valor: n => n.nf, render: n => [linkNota(n), e('span', 'vno-sub-in', ' / ' + n.serie)] },
        { id: 'forn', rotulo: P('Fornecedor', 'Supplier'), valor: n => n.f.nome, render: n => [e('span', 'vno-forte', n.f.nome), e('span', 'vno-sub vno-num', n.f.cnpj)] },
        { id: 'em', rotulo: P('Emissão', 'Issued'), tipo: 'data', valor: n => n.em },
        { id: 'un', rotulo: P('Unidade', 'Unit'), valor: n => n.un },
        { id: 'oc', rotulo: P('OC', 'PO'), valor: n => n.ocs.map(o => o.cod).join(', ') || '-' },
        { id: 'valor', rotulo: P('Valor', 'Amount'), tipo: 'numero', valor: n => n.vNf, render: n => moeda(n.vNf) },
        { id: 'sit', rotulo: P('Situação', 'Status'), valor: n => t(SIT[n.sit][0]), render: n => seloSit(n.sit) },
        { id: 'err', rotulo: P('Erros', 'Errors'), tipo: 'numero', valor: n => contar(n).e, render: n => e('span', contar(n).e ? 'vno-erro vno-num' : 'vno-sub-in vno-num', String(contar(n).e)) },
        { id: 'avi', rotulo: P('Avisos', 'Warnings'), tipo: 'numero', valor: n => contar(n).a },
        { id: 'c2', rotulo: P('2ª conferência', '2nd check'), valor: n => (n.conf[1] ? n.conf[1].dt : null), render: n => (n.conf[1] ? [seloSit(n.conf[1].sit), e('span', 'vno-sub vno-num', fmt.dataHora(n.conf[1].dt))] : e('span', 'vno-sub-in', P('Sem 2ª conferência', 'No 2nd check'))) },
        { id: 'trat', rotulo: P('Tratativa', 'Follow-up'), valor: n => (comTrat(n) ? t(TRAT[n.trat][0]) : ''), render: seloTrat }] });
    tab.classList.add('vno-lista');
    const pintarLista = () => {
      const q = norm(F.busca.trim()), base = db.notas.filter(noPeriodo);
      const l = base.filter(n => (!F.sit || n.sit === F.sit) && (!F.trat || (comTrat(n) && n.trat === F.trat))
        && (!q || norm([n.nf, n.f.nome, n.f.cnpj, dig(n.f.cnpj), n.chave].concat(n.ocs.map(o => o.cod)).join(' ')).includes(q)));
      tab.atualizar(l);
      cont.textContent = t(PP(x => l.length + (x === 'pt' ? ' de ' : ' of ') + base.length + (x === 'pt' ? ' nota(s)' : ' invoice(s)')));
    };
    const chTrat = ui.chips({ rotulo: P('Tratativa', 'Follow-up'), valor: F.trat, opcoes: [{ valor: '', texto: P('Todas', 'All') }].concat(Object.keys(TRAT).map(k => ({ valor: k, texto: TRAT[k][0] }))), aoMudar: v => { F.trat = v; pintarLista(); } });
    [...chTrat.children].forEach((b, i) => b.setAttribute('data-f', 'trat-' + (i ? Object.keys(TRAT)[i - 1] : 'todas')));
    const busca = ui.busca({ placeholder: P('Número, fornecedor, CNPJ, chave ou OC', 'Number, supplier, tax ID, access key or PO'), rotulo: P('Localizar nota', 'Find invoice'), valor: F.busca, aoDigitar: v => { F.busca = v; pintarLista(); } });
    busca.classList.add('vno-busca'); busca.input.setAttribute('data-f', 'busca');
    const sit = ui.select({ rotulo: P('Situação', 'Status'), valor: F.sit, opcoes: [{ valor: '', texto: P('Todas as situações', 'All statuses') }].concat(Object.keys(SIT).map(k => ({ valor: k, texto: SIT[k][0] }))), aoMudar: v => { F.sit = v; pintarLista(); } });
    sit.input.setAttribute('data-f', 'f-sit');
    pn.append(secao(P('Notas recebidas', 'Invoices received'), P('Notas fiscais conferidas', 'Checked invoices'),
      P('Cada linha é uma NF-e emitida para a empresa, da mais recente para a mais antiga. Selecione o número da nota para ver a comparação campo a campo com a ordem de compra.', 'Each row is an e-invoice issued to the company, from the newest to the oldest. Select the invoice number to see the field by field comparison with the purchase order.')),
      h('div', { class: 'vno-barra' }, chTrat, busca, sit, filtroPeriodo(pintarLista), cont), tab);
    pintarLista();
  }

  /* ---------- DETALHE: a nota e a OC lado a lado ---------- */
  const itemOc = (c, p) => (p.seq && c.ocs.length ? c.ocs[0].itens.find(x => x.seq === p.seq) : null);
  function estadoItem(n, c, p) {
    const it = n.itens.find(x => x.n === p.n), o = itemOc(c, p), fator = p.fator || 1, ehSoma = p.crit === 'SOMA';
    const divs = c.divs.filter(d => d.item === p.n), qConv = it.qtd * fator, parcial = !!o && !ehSoma && qConv < o.qtd - 1e-9;
    const erroQtd = divs.some(d => d.grav === 'ERRO' && CAMPO[d.chave][1] === 'quantidade');
    return { it, o, fator, ehSoma, divs, qConv, parcial, parcialRegular: parcial && !erroQtd };
  }
  const tabelaCmp = (titulo3, linhas) => h('div', { class: 'ph-tabela-wrap vno-cmp-wrap', role: 'region', tabindex: '0', 'aria-label': titulo3 },
    h('table', { class: TAB + ' vno-cmp' },
      h('thead', null, h('tr', null, [P('Campo', 'Field'), P('Nota fiscal', 'Invoice'), titulo3, P('Resultado', 'Result')].map(c => h('th', { scope: 'col' }, h('span', null, c))))),
      h('tbody', null, linhas.map(l => h('tr', { class: l.cls || null }, h('th', { scope: 'row' }, h('span', null, l.rot)), h('td', null, l.nota), h('td', null, l.oc), h('td', { class: 'vno-res' }, l.res))))));
  function blocoDivs(n, divs, okTxt, extra) {
    const ord = divs.slice().sort((a, b) => (a.grav === b.grav ? 0 : a.grav === 'ERRO' ? -1 : 1));
    if (!ord.length && !extra) return h('div', { class: 'vno-ok' }, A.icone('circle-check'), h('span', null, okTxt));
    return h('div', { class: 'vno-divs' }, ord.map(d => cartaoDiv(n, d)), extra);
  }
  function cartaoDiv(n, d) {
    const erro = d.grav === 'ERRO', val = (rot, v) => h('span', null, e('small', null, rot), v);
    const onde = [t(GRUPO[CAMPO[d.chave][2]]), d.oc && t(P('OC ', 'PO ')) + d.oc, d.seq && t(P('seq. ', 'line ')) + d.seq].filter(Boolean).join(' · ');
    return h('article', { class: 'vno-dv tom-' + (erro ? 'erro' : 'alerta') }, A.icone(erro ? 'circle-x' : 'triangle-alert'),
      h('div', { class: 'vno-dv-c' },
        h('p', null, h('b', null, t(erro ? P('Erro', 'Error') : P('Aviso', 'Warning')) + ' · ' + t(CAMPO[d.chave][0])), ' ', e('span', 'vno-sub-in', onde)),
        h('div', { class: 'vno-vals vno-num' }, val(P('Nota', 'Invoice'), fv(d.vn, d)), val(P('OC', 'PO'), fv(d.vo, d)), d.dif != null && val(P('Diferença', 'Difference'), d.chave === 'prazo' ? PP(l => d.dif + (l === 'pt' ? ' dia(s)' : ' day(s)')) : fdif(d))),
        h('p', null, h('em', null, P('Regra: ', 'Rule: ')), REGRA[d.chave][0]),
        h('p', null, h('em', null, P('O que fazer: ', 'What to do: ')), REGRA[d.chave][1]),
        d.chave !== 'ocalterada' && h('div', null, btn(P('Não aplicar mais', 'Stop flagging this'), () => foraModal(P('Não aplicar mais esta divergência', 'Stop flagging this mismatch'), P('Regras de exceção', 'Exception rules')), { ic: 'ban', tom: 'fantasma', f: 'nao-aplicar',
          titulo: P('Criar regra de exceção: esta divergência deixa de ser apontada nas próximas conferências', 'Create an exception rule: this mismatch stops being flagged in the next checks') }))));
  }
  function linhasCapa(n, c) {
    const o = c.ocs[0], sem = !o;
    const marca = col => { const l = c.divs.filter(d => d.item == null && CAMPO[d.chave][1] === col); return l.find(d => d.grav === 'ERRO') || l[0]; };
    const L = (col, rot, nota, oc, res) => { const m = marca(col), x = c.ign.find(d => d.item == null && CAMPO[d.chave][1] === col);
      return { rot, nota, oc: sem ? '-' : oc(), cls: clsMarca(m), res: m ? chipMarca(m) : x ? chipExc(x) : sem ? (n.fora ? neutro(P('Não se aplica', 'Not applicable')) : neutro(P('Sem OC', 'No PO'), P('Nenhuma OC localizada para a nota; não há com o que comparar.', 'No PO found for the invoice; there is nothing to compare with.'))) : res() }; };
    const pedidos = [...new Set(n.itens.map(i => i.xPed).filter(Boolean))];
    const totMerc = sem ? 0 : soma(c.ocs, x => x.totMerc), totOc = sem ? 0 : soma(c.ocs, x => x.totOc);
    const mesmaRaiz = !sem && n.transp !== o.transp && dig(n.transp).slice(0, 8) === dig(o.transp).slice(0, 8);
    const parcelas = t(PP(l => n.dups.length + (l === 'pt' ? ' parcela(s)' : ' installment(s)'))) + '\n' + n.dups.map(d => d.n + ': ' + fmt.data(d.venc) + ' · ' + moeda(d.v)).join('\n');
    return [
      L('oc', P('Ordem de compra', 'Purchase order'), pedidos.length ? t(P('Pedido informado: ', 'Order informed: ')) + pedidos.join(', ') : t(P('Pedido não informado no item do XML', 'Order not informed on the XML item')), () => o.cod + ' · ' + t(SIT_OC[o.sit]),
        () => (o.sit === 'aberta' ? selo(P('Em aberto', 'Open'), 'ok', null, P('OC localizada no ERP, do mesmo fornecedor e em aberto.', 'PO found in the ERP, from the same supplier and open.')) : neutro(P('Informativo', 'Informational')))),
      L('fornecedor', P('Fornecedor', 'Supplier'), n.f.nome + '\n' + n.f.cnpj, () => n.f.cod + ' · ' + n.f.cnpj, igual),
      L('unidade', P('Unidade', 'Unit'), n.un + ' · ' + UNS[n.un], () => n.un + ' · ' + UNS[n.un], igual),
      L('pagamento', P('Condição e parcelas', 'Terms and installments'), parcelas, () => condTxt(o.cond), () => selo(P('Igual', 'Equal'), 'ok', null, P('Número de parcelas e prazos de vencimento conferidos com a condição da OC.', 'Number of installments and due dates checked against the PO terms.'))),
      L('frete', P('Frete', 'Freight'), t(MOD_FRETE[n.modFrete]) + '\n' + moeda(n.vFrete), () => t(P('Tipo ', 'Type ')) + o.tipo + '\n' + moeda(o.frete), igual),
      L('transportadora', P('Transportadora', 'Carrier'), n.transp, () => o.transp, () => (mesmaRaiz ? selo(P('Mesma transportadora', 'Same carrier'), 'neutro', EQV, P('Mesma raiz de CNPJ: a mesma transportadora, outro estabelecimento.', 'Same tax ID root: the same carrier, another branch.')) : igual())),
      L('prazo', P('Emissão × prazo de entrega', 'Issue × delivery date'), t(P('Emissão ', 'Issued ')) + fmt.data(n.em), () => t(P('Prazo ', 'Due ')) + fmt.data(o.prazo), () => selo(P('No prazo', 'On time'), 'ok', null, P('A nota foi emitida até o prazo de entrega previsto na OC.', 'The invoice was issued by the delivery date on the PO.'))),
      L('mercadoria', P('Total das mercadorias', 'Goods total'), moeda(n.vProd), () => moeda(totMerc), () => (Math.abs(n.vProd - totMerc) < 0.005 ? igual()
        : selo(P('Confere com os itens', 'Matches the items'), 'ok', null, P('O total dos produtos confere com a soma dos itens a preço da OC; o total da OC considera todos os itens pedidos e a diferença é esperada em entrega parcial.', 'The goods total matches the sum of the items at PO prices; the PO total covers every item ordered and the difference is expected in a partial delivery.')))),
      L('impostos', P('IPI · ICMS · ICMS-ST da nota', 'Invoice IPI · ICMS · ICMS-ST'), 'IPI ' + moeda(n.vIpi) + '\nICMS ' + moeda(n.vIcms) + ' (' + t(P('base ', 'base ')) + moeda(n.vProd) + ')\nST ' + moeda(0), () => t(P('Conferidos por item', 'Checked per item')),
        () => neutro(P('Informativo', 'Informational'), P('Os impostos são conferidos item a item, logo abaixo.', 'Taxes are checked item by item, right below.'))),
      L('total', P('Total', 'Total'), moeda(n.vNf), () => moeda(totOc), () => (Math.abs(n.vNf - totOc) < 0.005 ? igual()
        : selo(P('Diferente', 'Different'), 'info', null, P('O valor da OC considera todos os itens pedidos; a diferença é esperada em entrega parcial. Os itens são conferidos um a um logo abaixo.', 'The PO amount covers every item ordered; the difference is expected in a partial delivery. Items are checked one by one right below.')))),
    ];
  }
  function cartaoItem(n, c, p) {
    const { it, o, fator, ehSoma, divs, qConv, parcial, parcialRegular } = estadoItem(n, c, p);
    const ign = c.ign.filter(d => d.item === p.n);
    const marca = col => divs.find(d => CAMPO[d.chave][1] === col && d.grav === 'ERRO') || divs.find(d => CAMPO[d.chave][1] === col);
    const res = (col, padrao) => { const m = marca(col); if (m) return chipMarca(m); const x = ign.find(d => CAMPO[d.chave][1] === col); if (x) return chipExc(x); if (!o) return e('span', 'vno-sub-in', '-'); return padrao(); };
    const er = divs.filter(d => d.grav === 'ERRO').length, av = divs.length - er;
    const fatorChip = () => selo(PP(l => (l === 'pt' ? 'Confere com fator ' : 'Matches with factor ') + fator), 'neutro', EQV, P('Conferido depois de converter a nota para a unidade da OC pelo fator de embalagem.', 'Checked after converting the invoice to the PO unit with the packaging factor.'));
    const somaChip = () => selo(P('Conferido pela soma', 'Checked by the sum'), 'ok', null, P('Item conferido pela soma dos itens da nota na linha genérica da OC.', 'Item checked by the sum of the invoice items on the generic PO line.'));
    const valorOc = o && !ehSoma ? r2(qConv * o.preco) : null;
    const L = (rot, nota, oc, conf, col) => ({ rot, nota, oc, res: conf, cls: col ? clsMarca(marca(col)) : null });
    const linhas = [
      L(P('Produto', 'Product'), [h('b', null, it.cProd), e('span', 'vno-sub', it.xProd)], o ? [h('b', null, o.mat), e('span', 'vno-sub', o.descr)] : c.ocs.length ? t(P('Item sem linha correspondente na OC', 'Item with no matching PO line')) : '-',
        o ? [marca('produto') && chipMarca(marca('produto')), e('span', 'vno-sub', CRIT[p.crit])] : marca('produto') ? chipMarca(marca('produto')) : e('span', 'vno-sub-in', '-'), 'produto'),
      L('NCM', it.ncm, o ? o.ncm : '-', res('ncm', () => (ehSoma ? neutro(P('Informativo', 'Informational'), P('Na linha genérica da OC o NCM não é conferido item a item.', 'On the generic PO line the NCM is not checked item by item.')) : igual())), 'ncm'),
      L('CFOP', it.cfop, o ? o.cfop : '-', res('cfop', () => selo(P('Compatível', 'Compatible'), 'ok', null, P('A origem da operação da nota (estadual, interestadual ou exterior) corresponde à prevista na OC.', 'The origin of the invoice operation (in-state, interstate or foreign) matches the one on the PO.'))), 'cfop'),
      L(P('Unidade', 'Unit'), it.un, o ? o.un : '-', res('unidade', () => (ehSoma ? neutro(P('Informativo', 'Informational'), P('Na linha genérica da OC a unidade não é conferida; vale a soma dos itens.', 'On the generic PO line the unit is not checked; the sum of the items applies.'))
        : p.fator ? fatorChip() : p.eqv ? selo(P('Equivalente', 'Equivalent'), 'neutro', EQV, PP(l => (l === 'pt' ? 'Unidades equivalentes (' : 'Equivalent units (') + it.un + ' = ' + o.un + ')')) : igual())), 'unidade'),
      L(P('Quantidade', 'Quantity'), p.fator ? fmt.num(it.qtd) + ' ' + it.un + '\n= ' + fmt.num(qConv) + ' ' + o.un : fmt.num(it.qtd) + ' ' + it.un,
        o ? t(P('Pedido ', 'Ordered ')) + fmt.num(o.qtd) + ' · ' + t(P('saldo ', 'balance ')) + fmt.num(o.saldo) : '-',
        res('quantidade', () => (ehSoma ? somaChip() : parcial ? [selo(P('Entrega parcial', 'Partial delivery'), 'ok', null, P('Entrega parcial é situação regular: a quantidade da nota é menor que a pedida na OC.', 'A partial delivery is a regular situation: the invoice quantity is below the quantity ordered on the PO.')),
          e('span', 'vno-sub', t(P('OC em aberto · saldo a receber ', 'PO open · balance to receive ')) + fmt.num(o.saldo))] : p.fator ? fatorChip() : igual())), 'quantidade'),
      L(P('Preço unitário', 'Unit price'), p.fator ? moeda(it.preco) + ' / ' + it.un + '\n= ' + moeda(it.preco / fator) + ' / ' + o.un : moeda(it.preco), o ? moeda(o.preco) : '-',
        res('preco', () => (ehSoma ? somaChip() : p.fator ? fatorChip() : igual())), 'preco'),
      L(P('Valor do item', 'Item amount'), moeda(it.vProd), !o ? '-' : ehSoma ? e('span', 'vno-sub', P('Conferido pela soma na linha genérica da OC', 'Checked by the sum on the generic PO line')) : [moeda(valorOc), e('span', 'vno-sub', P('quantidade da nota × preço da OC', 'invoice quantity × PO price'))],
        res('total', () => (ehSoma ? somaChip() : Math.abs(it.vProd - valorOc) <= 0.01 ? igual() : selo(P('Diferente', 'Different'), 'info', null, P('A diferença decorre do preço unitário, conferido na linha acima.', 'The difference comes from the unit price, checked on the line above.')))), 'total'),
      L('IPI', pc(it.ipi), o ? pc(o.ipi) : '-', res('ipi', igual), 'ipi'),
      L('ICMS', pc(it.icms), o ? pc(o.icms) : '-', res('icms', igual), 'icms'),
      L('ICMS-ST', t(P('Sem ST', 'No ST')), o ? t(P('Sem ST', 'No ST')) : '-', res('st', () => selo(P('Compatível', 'Compatible'), 'ok', null, P('Comparada a presença de ICMS-ST na nota e na OC.', 'The presence of ICMS-ST was compared on the invoice and on the PO.'))), 'st'),
    ];
    const situacao = !o ? (c.ocs.length ? selo(P('Sem par na OC', 'No PO pair'), 'alerta') : n.fora ? neutro(P('Não se aplica', 'Not applicable')) : neutro(P('Sem OC', 'No PO')))
      : er ? selo(PP(l => er + (l === 'pt' ? ' divergência(s)' : ' mismatch(es)')), 'erro') : av ? selo(PP(l => av + (l === 'pt' ? ' aviso(s)' : ' warning(s)')), 'alerta')
        : parcialRegular ? selo(P('Entrega parcial', 'Partial delivery'), 'ok') : selo(P('Confere', 'Matches'), 'ok');
    const infoCard = (tom, ic, titulo, ...ps) => h('article', { class: 'vno-dv tom-' + tom }, A.icone(ic), h('div', { class: 'vno-dv-c' }, h('p', null, h('b', null, titulo)), ps.map(x => h('p', null, x))));
    const oc0 = c.ocs[0];
    const extra = parcialRegular ? infoCard('info', 'info', P('Situação regular · Entrega parcial', 'Regular situation · Partial delivery'),
      PP(l => (l === 'pt' ? 'A nota entrega ' : 'The invoice delivers ') + fmt.num(qConv) + ' ' + o.un + (l === 'pt' ? ' das ' : ' of the ') + fmt.num(o.qtd) + (l === 'pt' ? ' pedidas na OC ' : ' ordered on PO ') + oc0.cod
        + (l === 'pt' ? '. A OC está em aberto, com saldo a receber de ' : '. The PO is open, with a balance of ') + fmt.num(o.saldo) + (l === 'pt' ? '.' : ' to receive.')),
      [h('em', null, P('O que fazer: ', 'What to do: ')), t(P('Nenhuma ação é necessária.', 'No action is needed.'))])
      : ehSoma && o ? infoCard('info', 'info', P('Situação regular · Linha genérica', 'Regular situation · Generic line'),
        PP(l => (l === 'pt' ? 'Os itens conferidos pela soma totalizam ' : 'The items checked by the sum add up to ') + moeda(soma(n.pares.filter(x => x.crit === 'SOMA'), x => n.itens.find(y => y.n === x.n).vProd))
          + (l === 'pt' ? ' e cabem na linha genérica ' : ' and fit the generic line ') + o.seq + (l === 'pt' ? ' da OC ' : ' of PO ') + oc0.cod + ' (' + moeda(o.qtd * o.preco) + ').'))
        : !o && !divs.length && c.ocs.length ? infoCard('alerta', 'triangle-alert', P('Aviso · Item sem linha correspondente na OC', 'Warning · Item with no matching PO line'), P('Nenhuma linha da OC corresponde a este item.', 'No PO line matches this item.'))
          : null;
    return ui.cartao({ classe: 'vno-item', conteudo: [
      h('div', { class: 'vno-it-h' }, e('span', 'vno-it-n', 'ITEM ' + it.n), e('span', 'vno-it-d', it.xProd),
        e('span', 'vno-sub-in vno-num', (o ? t(P('OC ', 'PO ')) + oc0.cod + ' · ' + t(P('seq. ', 'line ')) + o.seq : t(P('OC não identificada', 'PO not identified'))) + (it.xPed ? ' · ' + t(P('pedido no XML ', 'order in the XML ')) + it.xPed + (it.nItemPed ? ' ' + t(P('item ', 'item ')) + it.nItemPed : '') : '')), situacao),
      tabelaCmp(P('Ordem de compra', 'Purchase order'), linhas),
      c.ocs.length ? blocoDivs(n, divs, P('Todos os campos do item conferem com a ordem de compra.', 'Every item field matches the purchase order.'), extra) : null] });
  }
  function detalhe(pn) {
    const n = db.notas.find(x => x.id === E.nota);
    if (!n) { E.nota = null; return false; }
    const c1 = n.conf[0], c2 = n.conf[1], c = (E.conf === 2 && c2) || c1;
    const er = c.divs.filter(d => d.grav === 'ERRO').length, av = c.divs.length - er, semEntrada = n.fora || n.cancelada;
    const parcial = n.pares.some(p => estadoItem(n, c, p).parcialRegular);
    const ocs = c.ocs.map(o => o.cod).join(', ');
    const voltar = btn(P('Voltar para a lista', 'Back to the list'), () => { const nf = n.nf; E.nota = null; abasEl.recarregar(); focar('nota-' + nf); }, { ic: 'voltar', f: 'voltar' });
    const cab = ui.cartao({ classe: 'vno-cab', conteudo: [
      h('div', { class: 'vno-cab-l1' },
        h('div', { class: 'vno-cab-tx' },
          h('h2', { class: 'ph-h2' }, 'NF-e ', e('span', 'vno-num', String(n.nf)), ' / ' + n.serie + ' · ' + n.f.nome),
          e('p', 'vno-sub', t(P('Valor total ', 'Total amount ')) + moeda(n.vNf) + ' · ' + t(P('OC ', 'PO ')) + (ocs || t(P('não identificada', 'not identified'))) + ' · ' + t(P('unidade ', 'unit ')) + n.un + ' · ' + t(n.nat)),
          h('p', { class: 'vno-chave', title: P('Chave de acesso', 'Access key') }, t(P('Chave ', 'Key ')) + chaveFmt(n.chave))),
        h('div', { class: 'vno-linha' }, seloSit(n.sit), parcial && selo(P('Entrega parcial regular', 'Regular partial delivery'), 'ok'),
          er > 0 && selo(PP(l => er + (l === 'pt' ? ' erro(s)' : ' error(s)')), 'erro'), av > 0 && selo(PP(l => av + (l === 'pt' ? ' aviso(s)' : ' warning(s)')), 'alerta'))),
      h('dl', { class: 'ph-dados' }, [[P('Fornecedor', 'Supplier'), n.f.cnpj], [P('Emissão', 'Issued'), fmt.dataHora(n.em)], [P('Ordens de compra', 'Purchase orders'), ocs || '-'],
        [P('1ª conferência · chegada do XML', '1st check · XML arrival'), fmt.dataHora(c1.dt)],
        [P('2ª conferência · entrada no ERP', '2nd check · ERP receipt'), c2 ? fmt.dataHora(c2.dt) : semEntrada ? '-' : t(P('Aguardando entrada', 'Awaiting receipt'))],
        [P('Tratativa', 'Follow-up'), seloTrat(n)]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', { class: 'vno-num' }, v))))] });
    const chConf = ui.chips({ rotulo: P('Conferência', 'Check'), valor: c.num, aoMudar: v => { E.conf = v; abasEl.recarregar(); focar('conf-' + v); }, opcoes: [
      { valor: 1, texto: t(P('1ª conferência ', '1st check ')) + fmt.dataHora(c1.dt) },
      { valor: 2, texto: t(P('2ª conferência ', '2nd check ')) + (c2 ? fmt.dataHora(c2.dt) : semEntrada ? t(P('não se aplica', 'not applicable')) : t(P('aguardando', 'pending'))) }] });
    [...chConf.children].forEach((b, i) => b.setAttribute('data-f', 'conf-' + (i + 1)));
    if (!c2) chConf.children[1].setAttribute('disabled', '');
    const legenda = h('div', { class: 'vno-legenda' }, e('span', 'vno-sub-in', P('Legenda:', 'Legend:')), selo(P('Confere', 'Matches'), 'ok'), selo(P('Entrega parcial (regular)', 'Partial delivery (regular)'), 'ok'),
      selo(P('Equivalente ou com fator', 'Equivalent or with factor'), 'neutro', EQV), neutro(P('Informativo ou sem comparação', 'Informational or not compared')),
      selo(P('Aviso: conferir, sem bloqueio', 'Warning: check, no block'), 'alerta'), selo(P('Erro: exige tratativa', 'Error: needs follow-up'), 'erro'));
    const ign = c.ign.length ? h('details', { class: 'vno-exc', 'data-f': 'ignoradas' },
      h('summary', null, PP(l => c.ign.length + (l === 'pt' ? ' divergência(s) ignorada(s) por regra de exceção' : ' mismatch(es) ignored by an exception rule'))),
      h('ul', null, c.ign.map(d => h('li', null, h('b', null, CAMPO[d.chave][0]), e('span', 'vno-num', ' · ' + t(P('nota ', 'invoice ')) + fv(d.vn, d) + ' · ' + t(P('OC ', 'PO ')) + fv(d.vo, d)), e('span', 'vno-sub-in', ' · ' + t(P('regra nº ', 'rule no. ')) + d.ex.id + ': ' + t(d.ex.motivo)))))) : null;
    const avisos = [
      n.fora && ui.aviso(n.fora, 'info'),
      n.cancelada && ui.aviso(P('Nota cancelada pelo fornecedor na SEFAZ: não deve dar entrada no ERP. A conferência fica guardada como foi feita.', 'Invoice canceled by the supplier with the tax authority: it must not be received in the ERP. The check stays saved as it was done.'), 'info'),
      !n.fora && !c.ocs.length && ui.aviso([h('p', null, h('b', null, P('Nenhuma ordem de compra localizada', 'No purchase order found'))),
        h('p', null, P('O fornecedor não informou o pedido no XML nem nas informações complementares, ou informou um número que não existe no ERP com o mesmo CNPJ.', 'The supplier did not inform the order in the XML or in the additional information, or informed a number that does not exist in the ERP with the same tax ID.')),
        h('p', null, P('O que fazer: confirmar com o solicitante se a compra foi autorizada e pedir a emissão da OC antes da entrada, ou registrar a justificativa na tratativa.', 'What to do: confirm with the requester that the purchase was authorized and ask for the PO to be issued before the receipt, or record the reason in the follow-up.'))], 'alerta'),
    ];
    const alt = c.num === 2 ? ui.cartao({ titulo: P('Alterações na OC entre a 1ª e a 2ª conferência', 'PO changes between the 1st and the 2nd check'), classe: 'vno-alt', conteudo: c.mud.length
      ? [e('p', 'vno-sub', P('Valor de cada campo antes e depois', 'Value of each field before and after')), ui.tabela({ rotulo: P('Alterações na OC', 'PO changes'), busca: false, linhas: c.mud, colunas: [
        { id: 'oc', rotulo: P('OC', 'PO'), valor: () => String(c1.ocs[0].cod) }, { id: 'onde', rotulo: P('Onde', 'Where'), valor: m => t(m.onde) }, { id: 'campo', rotulo: P('Campo', 'Field'), valor: m => t(m.campo) },
        { id: 'antes', rotulo: P('Na 1ª conferência', 'On the 1st check'), valor: m => fv(m.antes, m) }, { id: 'depois', rotulo: P('Na 2ª conferência', 'On the 2nd check'), valor: m => fv(m.depois, m) }] })]
      : h('div', { class: 'vno-ok' }, A.icone('circle-check'), h('span', null, P('A OC não mudou entre as duas conferências.', 'The PO did not change between the two checks.'))) }) : null;
    const capa = ui.cartao({ titulo: P('Capa da nota', 'Invoice header'), classe: 'vno-capa', conteudo: [e('p', 'vno-sub', P('Dados gerais comparados com a OC', 'General data compared with the PO')),
      tabelaCmp(P('Ordem de compra', 'Purchase order'), linhasCapa(n, c)), c.ocs.length ? blocoDivs(n, c.divs.filter(d => d.item == null), P('Os dados gerais conferem com a ordem de compra.', 'The general data match the purchase order.')) : null] });
    const marcarDiv = ui.marcar({ rotulo: P('Somente itens com divergência', 'Only items with mismatches'), marcado: !!E.soDiv, aoMudar: v => { E.soDiv = v; abasEl.recarregar(); focar('so-div'); } });
    marcarDiv.input.setAttribute('data-f', 'so-div');
    const visiveis = n.pares.filter(p => !E.soDiv || !itemOc(c, p) || c.divs.some(d => d.item === p.n));
    pn.append(h('div', { class: 'vno-pilha vno-det' }, h('div', null, voltar), cab, h('div', { class: 'vno-confs' }, chConf, legenda), ign, avisos, alt, capa,
      h('div', { class: 'vno-itens-h' }, h('h3', { class: 'ph-h3' }, P('Itens da nota', 'Invoice items')), e('span', 'vno-sub-in vno-num', PP(l => n.pares.length + (l === 'pt' ? ' item(ns)' : ' item(s)'))), marcarDiv),
      visiveis.length ? visiveis.map(p => cartaoItem(n, c, p)) : ui.vazio({ titulo: P('Nenhum item com divergência.', 'No item with mismatches.'), texto: P('Desmarque o filtro para ver todos os itens.', 'Clear the filter to see every item.') }),
      cartaoTratativa(n),
      e('p', 'vno-sub', t(P('1ª conferência em ', '1st check on ')) + fmt.dataHora(c1.dt) + ' · ' + t(P('entrada no ERP ', 'ERP receipt ')) + (n.dtEntrada ? fmt.dataHora(n.dtEntrada) : '-') + ' · ' + t(P('2ª conferência ', '2nd check ')) + (c2 ? fmt.dataHora(c2.dt) : semEntrada ? t(P('não se aplica', 'not applicable')) : t(P('pendente', 'pending'))))));
    return true;
  }
  function cartaoTratativa(n) {
    let st = n.trat === 'PENDENTE' ? 'EM_TRATATIVA' : n.trat;
    const chips = ui.chips({ rotulo: P('Status da tratativa', 'Follow-up status'), valor: st, opcoes: Object.keys(TRAT).map(k => ({ valor: k, texto: TRAT[k][0] })), aoMudar: v => { st = v; } });
    [...chips.children].forEach((b, i) => b.setAttribute('data-f', 'st-' + Object.keys(TRAT)[i]));
    const area = ui.campo({ tipo: 'area', rotulo: P('Descrição da tratativa', 'Follow-up description'), linhas: 3, placeholder: P('Descreva a ação tomada, o responsável contatado e o prazo combinado.', 'Describe the action taken, who was contacted and the agreed deadline.') });
    area.input.setAttribute('maxlength', '2000'); area.input.setAttribute('data-f', 'trat-texto');
    const registrar = () => {
      const tx = area.valor();
      if (!tx) { area.erro(P('Informe o texto da tratativa.', 'Enter the follow-up text.')); area.input.focus(); return; }
      ui.backend({ titulo: P('Registrar a tratativa da nota', 'Record the invoice follow-up'), subtitulo: 'NF-e ' + n.nf + ' · ' + n.f.nome, escrita: 'create', velocidade: 1.5,
        passos: [S('api', P('Recebe a tratativa', 'Receives the follow-up'), 40), S('regra', P('Confere o acesso ao projeto', 'Checks project access'), 20),
          S('sql', P('Grava a tratativa e o histórico no hub', 'Writes the follow-up and the history in the hub'), 45), S('erp', P('Nada é gravado no ERP', 'Nothing is written to the ERP'), 0, 'pulado')],
        resumo: P('Tratativa registrada. O ERP não foi alterado.', 'Follow-up recorded. The ERP was not changed.'),
        aoConcluir: () => { n.trat = st; n.hist.unshift({ st, quem: VISITANTE, dt: new Date(), texto: tx }); abasEl.recarregar(); ui.toast(P('Tratativa registrada.', 'Follow-up recorded.')); } });
    };
    return ui.cartao({ titulo: P('Tratativa', 'Follow-up'), classe: 'vno-trat', acoes: seloTrat(n), conteudo: [
      e('p', 'vno-sub', P('Registro interno do hub. Nada é gravado no ERP.', 'Internal hub record. Nothing is written to the ERP.')), chips, area,
      h('div', null, btn(P('Registrar tratativa', 'Record follow-up'), registrar, { tom: 'primario', ic: 'circle-check', f: 'trat-registrar' })),
      n.hist.length ? h('ol', { class: 'vno-hist' }, n.hist.map(x => h('li', { class: 'ph-lista-item' }, h('div', { class: 'vno-linha' }, selo(TRAT[x.st][0], TRAT[x.st][1]), h('b', null, x.quem), e('span', 'vno-sub-in vno-num', fmt.dataHora(x.dt))), h('p', null, x.texto))))
        : e('p', 'vno-sub', P('Nenhuma tratativa registrada para esta nota.', 'No follow-up recorded for this invoice.'))] });
  }

  /* ---------- ciclo da rotina: o XML novo da demonstração chega (1ª conferência) e uma nota que entrou no ERP ganha a 2ª ---------- */
  function rodarCiclo() {
    const nova = db.chegou ? null : CHEGADA, seg = db.notas.find(n => n.ciclo), nada = !nova && !seg;
    ui.backend({ titulo: P('Ciclo da rotina de conferência', 'Check routine cycle'), subtitulo: P('Rotina automática em segundo plano', 'Background scheduled job'), velocidade: 1.4,
      passos: [S('job', P('Começa o ciclo da rotina', 'The routine cycle starts'), 60),
        S('arquivo', P('Lê os XML novos na pasta de XML', 'Reads the new XML files in the XML folder'), 240, nova ? 'ok' : 'pulado'),
        S('erp', P('Localiza a OC pelo pedido informado no XML e lê as linhas', 'Finds the PO from the order informed in the XML and reads its lines'), 320, nova ? 'ok' : 'pulado'),
        S('regra', P('Compara nota e OC campo a campo, ao centavo', 'Compares invoice and PO field by field, to the cent'), 280, nova ? 'ok' : 'pulado'),
        S('erp', P('2ª conferência: lê as notas que entraram no ERP e a OC daquele momento', '2nd check: reads the invoices received in the ERP and the PO at that moment'), 300, seg ? 'alerta' : 'pulado'),
        S('sql', P('Grava as conferências no hub', 'Writes the checks in the hub'), 90, nada ? 'pulado' : 'ok')],
      resumo: nada ? P('Nenhum XML novo e nenhuma nota nova no ERP desde o último ciclo.', 'No new XML and no new invoice in the ERP since the last cycle.')
        : PP(l => [nova && (l === 'pt' ? '1 nota nova conferida na chegada do XML' : '1 new invoice checked on XML arrival'), seg && (l === 'pt' ? '1 nota com a 2ª conferência: OC alterada após a emissão' : '1 invoice with the 2nd check: PO changed after issue')].filter(Boolean).join(' · ') + '.'),
      aoConcluir: () => {
        const agora = new Date();
        if (nova) { db.chegou = true; db.notas.push(montarNota(nova, new Date(agora.getTime() - 2 * H))); }
        if (seg) { segunda(seg, agora, seg.ciclo.alt, seg.ciclo.divs.map(d => div(seg, d))); seg.ciclo = null; situar(seg); }
        db.ultimoCiclo = agora;
        db.ultimaMsg = nada ? P('Ciclo concluído sem novidades.', 'Cycle finished with nothing new.') : P('Ciclo concluído com notas novas.', 'Cycle finished with new invoices.');
        pintar('ciclo');
        ui.toast(nada ? P('Nada novo neste ciclo.', 'Nothing new in this cycle.') : P('Ciclo concluído: notas conferidas.', 'Cycle finished: invoices checked.'), nada ? 'info' : 'ok');
      } });
  }
})();
