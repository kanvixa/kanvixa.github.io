// Brazilian Portuguese for this demo. Each key is the exact English text of a text node or attribute; see ../i18n.js.
window.KX_PT = {
  // Page and intro
  'Mini Kanban Board': 'Quadro kanban compacto',
  'Mini kanban board': 'Quadro kanban compacto',
  'Drag a task or pick it up with Space and the arrow keys: a slot opens where it will land, and column counts and WIP limits update as it moves.':
    'Arraste uma tarefa ou pegue com Espaço e mova com as setas: um espaço se abre onde ela vai cair, e as contagens e os limites de WIP das colunas se atualizam enquanto ela anda.',
  'Light · comfortable density': 'Claro · densidade confortável',
  'Dark · compact density': 'Escuro · densidade compacta',
  'Opens with an empty column and one column over its WIP limit.': 'Já abre com uma coluna vazia e outra estourando o limite de WIP.',
  '© 2026 Vellicor and Drovanta · Fictional brands, people and tickets created for this demo.':
    '© 2026 Vellicor e Drovanta · Marcas, pessoas e tickets fictícios, criados para esta demonstração.',

  // Board headers
  'Vellicor Mobile · Sprint 14': 'Vellicor Mobile · 14ª sprint',
  'Jun 2 – Jun 13 · 9 days left': '2 a 13 de jun · faltam 9 dias',
  '3 of 11 done': '3 de 11 concluídas',
  'Drovanta Platform · On-call week 23': 'Plataforma Drovanta · Plantão da semana 23',
  'Rotation lead Noor Haddad · synced just now': 'Líder do plantão: Noor Haddad · sincronizado agora',
  '2 of 7 done': '2 de 7 concluídas',
  '1 column over limit': '1 coluna acima do limite',
  'Reset': 'Restaurar',

  // Keyboard hint
  'Space': 'Espaço',
  'pick up': 'pegar',
  'move': 'mover',
  'Esc': 'Esc',
  'cancel': 'cancelar',
  'Press and hold a card to drag it': 'Toque e segure um card para arrastar',

  // Columns
  'To do': 'A fazer',
  'In progress': 'Em andamento',
  'In review': 'Em revisão',
  'Done': 'Concluído',
  'Triage': 'Triagem',
  'Investigating': 'Investigando',
  'Fixing': 'Corrigindo',
  'Resolved': 'Resolvido',
  'Nothing queued. Drag a task here.': 'Nada na fila. Arraste uma tarefa para cá.',
  'Inbox zero. New alerts land here.': 'Caixa zerada. Novos alertas chegam aqui.',
  'Over limit by 1': '1 acima do limite',

  // Tags and chips
  'App': 'App',
  'API': 'API',
  'Design': 'Design',
  'QA': 'QA',
  'Bug': 'Bug',
  'Sev 2': 'Sev 2',
  'Sev 3': 'Sev 3',
  'DB': 'BD',
  'Infra': 'Infra',
  'Due Thu': 'Vence qui.',
  'Due today': 'Vence hoje',
  'Blocked': 'Bloqueada',
  'Story points:': 'Pontos:',

  // Assignees (screen reader text next to each avatar)
  'Assignee: Rhea Tan': 'Responsável: Rhea Tan',
  'Assignee: Dario Kim': 'Responsável: Dario Kim',
  'Assignee: Sami Petrov': 'Responsável: Sami Petrov',
  'Assignee: Mira Okafor': 'Responsável: Mira Okafor',
  'Assignee: Noor Haddad': 'Responsável: Noor Haddad',
  'Assignee: Ivo Lind': 'Responsável: Ivo Lind',
  'Assignee: Cass Mbeki': 'Responsável: Cass Mbeki',

  // Sprint cards
  'Empty state for saved searches': 'Estado vazio para buscas salvas',
  'Rate-limit headers on /v2/sync': 'Cabeçalhos de rate limit em /v2/sync',
  'Badge count drifts after logout': 'Contador do badge erra depois do logout',
  'Offline queue for photo uploads': 'Fila offline para upload de fotos',
  'Wire up OAuth refresh callback': 'Ligar o callback de refresh do OAuth',
  'Onboarding illustration set': 'Kit de ilustrações do onboarding',
  'Regression pass on the release build': 'Rodada de regressão no build de release',
  'Dark mode contrast fixes': 'Ajustes de contraste no modo escuro',
  'Paginate the activity feed': 'Paginar o feed de atividades',
  'Spacing tokens for Settings': 'Tokens de espaçamento em Configurações',
  'Crash-free sessions dashboard': 'Painel de sessões sem crash',

  // On-call cards
  'Spike in 502s on edge-eu-2': 'Pico de erros 502 no edge-eu-2',
  'Replica lag above 30 s': 'Atraso da réplica acima de 30 s',
  'Rotate expiring TLS certificates': 'Renovar certificados TLS perto de vencer',
  'Webhook retries fire twice': 'Retentativas de webhook disparam em dobro',
  'Vacuum stalled on events table': 'Vacuum travado na tabela de eventos',
  'Disk alert on build runner 7': 'Alerta de disco no runner de build 7',
  'Stale DNS after failover': 'DNS desatualizado depois do failover',

  // Screen reader help
  'Press Space or Enter to pick up this task. Use the arrow keys to move it, Space or Enter to drop it, and Escape to cancel.':
    'Pressione Espaço ou Enter para pegar esta tarefa. Use as setas para mover, Espaço ou Enter para soltar e Esc para cancelar.',

  // Built by the script (kxT)
  'Drop here': 'Solte aqui',
  'Over WIP limit': 'Estoura o limite de WIP',
  'Over limit by {n}': '{n} acima do limite',
  '{n} column over limit': '{n} coluna acima do limite',
  '{n} columns over limit': '{n} colunas acima do limite',
  '{done} of {total} done': '{done} de {total} concluídas',
  'Picked up {task}. {column}, position {pos} of {total}. Arrow keys move it, Space or Enter drops it, Escape cancels.':
    'Você pegou {task}. {column}, posição {pos} de {total}. Use as setas para mover, Espaço ou Enter para soltar e Esc para cancelar.',
  '{column}, position {pos} of {total}.': '{column}, posição {pos} de {total}.',
  'Moved {task} to {column}, position {pos} of {total}.': '{task} foi para {column}, posição {pos} de {total}.',
  '{task} is back in {column}.': '{task} voltou para {column}.',
  'Move cancelled. {task} is back in {column}.': 'Movimento cancelado. {task} voltou para {column}.',
  '{column} is over its WIP limit: {count} of {limit}.': '{column} passou do limite de WIP: {count} de {limit}.',
  'No more columns this way.': 'Não há mais colunas nessa direção.',
  'Already at the top of the column.': 'Já está no topo da coluna.',
  'Already at the bottom of the column.': 'Já está no fim da coluna.',
  'Board reset to the starting plan.': 'Quadro de volta ao plano inicial.',
};
