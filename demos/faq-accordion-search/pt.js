// Brazilian Portuguese for this demo. Each key is the exact English text of a text node or attribute; see ../i18n.js.
// faq-accordion-search.js translates the questions and answers itself (through kxT) before it indexes them, so the
// search and the highlight run on the Portuguese text. The example term and the result count are also chosen there.
// "fatura" appears in the same five answers as "invoice", so the opening search shows the same result.
window.KX_PT = {
  'FAQ Accordion with Search': 'FAQ com accordion e busca',
  'Help center': 'Central de ajuda',
  // The heading is two text nodes: "Questions," / "answered."
  'Questions,': 'Tire suas',
  'answered.': 'dúvidas.',
  'Search the questions': 'Buscar nas perguntas',
  'Search, for example: invoice': 'Busque, por exemplo: fatura',
  'Clear': 'Limpar',
  'Link to this answer': 'Link para esta resposta',
  'No question matches that search. Try a shorter word, or clear the search to see every question.':
    'Nenhuma pergunta corresponde a essa busca. Tente uma palavra mais curta ou limpe a busca para ver todas as perguntas.',

  'Can I change my plan later?': 'Posso trocar de plano depois?',
  'Yes. You can move up or down at any time from the billing page. When you upgrade, the new limits apply at once and the next invoice shows the difference for the days that remain.':
    'Sim. Você sobe ou desce de plano quando quiser, pela página de cobrança. No upgrade, os novos limites valem na hora e a próxima fatura traz a diferença proporcional aos dias restantes.',

  'Where do I find my invoices?': 'Onde encontro minhas faturas?',
  'Every invoice is listed under Settings, then Billing. You can download each one as a PDF, and the workspace owner also receives a copy by email on the day it is issued.':
    'Todas as faturas ficam em Configurações, depois Cobrança. Cada uma pode ser baixada em PDF, e o dono do workspace também recebe uma cópia por e-mail no dia da emissão.',

  'Which payment methods do you accept?': 'Quais formas de pagamento vocês aceitam?',
  'We accept the major credit and debit cards. Annual plans can also be paid by bank transfer: ask for an invoice from the billing page and it arrives within one business day.':
    'Aceitamos os principais cartões de crédito e débito. Planos anuais também podem ser pagos por transferência bancária: peça a fatura na página de cobrança e ela chega em até um dia útil.',

  'How does the free trial work?': 'Como funciona o teste gratuito?',
  'The trial lasts 14 days and includes every feature of the Team plan. You do not need a card to start. If you do nothing when it ends, the workspace moves to the free Starter plan.':
    'O teste dura 14 dias e inclui todos os recursos do plano Team. Não precisa de cartão para começar. Se você não fizer nada ao final, o workspace passa para o plano gratuito Starter.',

  'How do I invite my team?': 'Como convido minha equipe?',
  'Open Members and enter the email addresses, one per line. Each person receives a link that is valid for seven days. New seats appear on the next invoice.':
    'Abra Membros e digite os e-mails, um por linha. Cada pessoa recebe um link válido por sete dias. Os novos usuários entram na próxima fatura.',

  'Can I export my data?': 'Posso exportar meus dados?',
  'Yes. Owners can export every project as a ZIP file with the original assets and a JSON file that describes the structure. The export is ready in a few minutes.':
    'Sim. Os donos podem exportar cada projeto em um arquivo ZIP, com os arquivos originais e um JSON que descreve a estrutura. A exportação fica pronta em poucos minutos.',

  'How do you keep my work safe?': 'Como vocês protegem o meu trabalho?',
  'Data is encrypted in transit and at rest, and backups run every hour. The Scale plan adds single sign-on and an audit log of who changed what.':
    'Os dados são criptografados em trânsito e em repouso, e os backups rodam a cada hora. O plano Scale acrescenta login único (SSO) e um log de auditoria que mostra quem alterou o quê.',

  'What happens when I cancel?': 'O que acontece quando eu cancelo?',
  'Your plan stays active until the end of the period you paid for and no further invoice is issued. After that the workspace becomes read-only for 30 days, so you have time to export.':
    'Seu plano continua ativo até o fim do período já pago, e nenhuma nova fatura é emitida. Depois disso, o workspace fica em modo somente leitura por 30 dias, tempo suficiente para exportar.',
};
