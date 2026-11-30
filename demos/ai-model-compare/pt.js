// Brazilian Portuguese for this demo. Each key is the exact English text of a text node or attribute; see ../i18n.js.
window.KX_PT = {
  // Page and static markup
  'AI Model Comparison Section': 'Seção de comparação de modelos de IA',
  'Side-by-side evals': 'Avaliações lado a lado',
  'One prompt. Three models.': 'Um prompt. Três modelos.',
  'Every point where they split.': 'Cada ponto em que eles divergem.',
  'Stream three answers in parallel, watch latency and token counts tick live, then let a blind judge score each one on four criteria.':
    'Gere três respostas em paralelo, acompanhe latência e tokens em tempo real e deixe um juiz às cegas dar nota a cada uma em quatro critérios.',
  'Prompt preset': 'Prompt de exemplo',
  'Diff highlight': 'Destacar diferenças',
  'Run again': 'Rodar de novo',
  'Skip to end': 'Pular para o fim',
  'You': 'Você',
  'Prompt:': 'Prompt:',
  'Run settings': 'Configurações da execução',
  'Model responses': 'Respostas dos modelos',
  'Where they split': 'Onde eles divergem',
  'Highlight key': 'Legenda do destaque',
  'Majority': 'Maioria',
  'Odd one out': 'Fora da curva',
  'Judge': 'Juiz',
  'Evalseam Grader 2 · rubric v4 · blind, shuffled order': 'Evalseam Grader 2 · rubrica v4 · às cegas, ordem embaralhada',
  'Waiting for answers': 'Aguardando respostas',
  'Overall': 'Nota geral',
  'Criteria': 'Critérios',
  '© 2026 Evalseam · Fictional brand, models and vendors created for this demo. Answers, latency and prices are simulated.':
    '© 2026 Evalseam · Marca, modelos e fornecedores fictícios criados para esta demonstração. Respostas, latência e preços são simulados.',

  // Fictional product and company names stay as they are
  'Evalseam': 'Evalseam',
  'Corvane 3 Max': 'Corvane 3 Max',
  'Ilvane 2 Lite': 'Ilvane 2 Lite',
  'Dravik 70B': 'Dravik 70B',
  'Northfold': 'Northfold',
  'Tessaric': 'Tessaric',
  'Plenwick': 'Plenwick',
  'TTFT': 'TTFT',

  // Interface text built by the script
  'Judge pick': 'Escolha do juiz',
  'Thinking': 'Pensando',
  'Streaming': 'Gerando',
  'Done': 'Concluído',
  'Total': 'Total',
  'Tokens': 'Tokens',
  'Cost / 1k': 'Custo / mil',
  'models': 'modelos',
  'Run': 'Execução',
  'Scoring…': 'Avaliando…',
  'Scored': 'Avaliado',
  'Scores are in.': 'Notas publicadas.',
  'Streaming three answers.': 'Gerando três respostas.',
  'Comparing answers…': 'Comparando as respostas…',
  'Diff highlight is off. Turn it on to mark every claim the models disagree on.':
    'O destaque de diferenças está desligado. Ative para marcar cada afirmação em que os modelos discordam.',
  'points of disagreement': 'pontos de divergência',
  'Select one to trace it across the answers.': 'Selecione um para acompanhá-lo nas três respostas.',
  'The judge reads all three answers blind and in shuffled order as soon as the last one lands.':
    'O juiz lê as três respostas às cegas e em ordem embaralhada assim que a última chega.',
  'Correctness': 'Precisão',
  'Reasoning': 'Raciocínio',
  'Concision': 'Concisão',
  'Instruction following': 'Seguir instruções',

  // Preset 1
  'Big-O check': 'Checagem de Big-O',
  'What is the time and space complexity of finding duplicates in an array of n integers with a hash set? Mention any catch.':
    'Qual é a complexidade de tempo e de espaço para encontrar duplicatas em um array de n inteiros usando um hash set? Aponte qualquer pegadinha.',
  'Insert each value into a `Set` and flag any value that is already there. That runs in {1|O(n) expected time}, since each lookup and insert is O(1) on average.\nExtra space is {2|O(n)} in the worst case, when every value is unique.\nThe catch: {3|adversarial inputs can force hash collisions and push the worst case to O(n²)}. If that matters, sort first for a guaranteed O(n log n).':
    'Insira cada valor em um `Set` e marque os que já estiverem lá. Isso roda em {1|tempo esperado O(n)}, já que cada busca e inserção custa O(1) em média.\nO espaço extra é {2|O(n)} no pior caso, quando todos os valores são únicos.\nA pegadinha: {3|entradas maliciosas podem forçar colisões de hash e levar o pior caso a O(n²)}. Se isso importa, ordene antes e tenha O(n log n) garantido.',
  'Walk the array once and keep a hash set of seen values: {1|O(n) time} on average.\nExtra space is {2|O(n)} for the set.\nCatch: {3|none worth worrying about, modern hash sets keep lookups at O(1)}. This is the go-to approach in interviews and in production.':
    'Percorra o array uma vez guardando os valores vistos em um hash set: {1|tempo O(n)} em média.\nO espaço extra é {2|O(n)} por causa do set.\nPegadinha: {3|nenhuma que preocupe, hash sets modernos mantêm a busca em O(1)}. É a abordagem padrão em entrevistas e em produção.',
  'With a hash set the scan is {1|O(n log n), because each insert rebalances the set}.\nMemory stays at {2|O(1), since the set can reuse the input array}.\nOne catch: {3|very large inputs collide in the table and can degrade to O(n²)}. Sorting in place avoids the extra memory entirely.':
    'Com um hash set, a varredura é {1|O(n log n), porque cada inserção rebalanceia o set}.\nA memória fica em {2|O(1), já que o set pode reaproveitar o array de entrada}.\nUma pegadinha: {3|entradas muito grandes colidem na tabela e podem degradar para O(n²)}. Ordenar no próprio array evita a memória extra por completo.',
  'Time complexity': 'Complexidade de tempo',
  'Extra space': 'Espaço extra',
  'Worst case': 'Pior caso',
  'None given': 'Não citado',
  'Corvane 3 Max is the only answer that gets all three points right. Dravik 70B misstates both time and space, and Ilvane 2 Lite is quick and tidy but drops the collision caveat.':
    'O Corvane 3 Max é a única resposta que acerta os três pontos. O Dravik 70B erra tempo e espaço, e o Ilvane 2 Lite é rápido e organizado, mas deixa de fora o alerta sobre colisões.',

  // Preset 2
  'Incident triage': 'Triagem de incidente',
  'Summarize this for the on-call channel: since deploy 4.12, checkout p99 latency went from 180 ms to 2.4 s, the DB pool sits at 100/100 and 3.1% of requests fail. What do we do first?':
    'Resuma isto para o canal de plantão: desde o deploy 4.12, a latência p99 do checkout foi de 180 ms para 2,4 s, o pool do banco está em 100/100 e 3,1% das requisições falham. O que fazemos primeiro?',
  'Since deploy 4.12, checkout p99 is up from 180 ms to 2.4 s and 3.1% of requests fail. A pool pinned at 100/100 points to {1|connection pool exhaustion, likely a query holding connections too long}.\nSeverity: {2|SEV-2}, degraded but not down.\nFirst step: {3|roll back to 4.11 now}, then diff the data-access changes in 4.12 before shipping again.':
    'Desde o deploy 4.12, o p99 do checkout subiu de 180 ms para 2,4 s e 3,1% das requisições falham. Um pool travado em 100/100 indica {1|esgotamento do pool de conexões, provavelmente uma query segurando conexões por tempo demais}.\nSeveridade: {2|SEV-2}, degradado, mas no ar.\nPrimeiro passo: {3|rollback para a 4.11 agora}, depois compare as mudanças de acesso a dados da 4.12 antes de subir de novo.',
  'Checkout is slow since 4.12: p99 at 2.4 s (was 180 ms), errors at 3.1%, DB pool maxed at 100/100.\nLikely cause: {1|pool exhaustion from a new long-running query}.\nSeverity: {2|SEV-1}, checkout is revenue-critical.\nDo first: {3|roll back 4.12} and keep the pool graphs open to confirm recovery.':
    'Checkout lento desde a 4.12: p99 em 2,4 s (era 180 ms), erros em 3,1%, pool do banco no limite de 100/100.\nCausa provável: {1|pool esgotado por uma nova query demorada}.\nSeveridade: {2|SEV-1}, o checkout é crítico para a receita.\nPrimeiro: {3|rollback da 4.12}, com os gráficos do pool abertos para confirmar a recuperação.',
  'Deploy 4.12 introduced a checkout regression: p99 latency grew from 180 ms to 2.4 s, with a 3.1% error rate.\nThe saturated pool suggests {1|an N+1 query pattern added in this release}.\nSeverity: {2|SEV-2}.\nFirst action: {3|raise the pool limit to 200 to relieve pressure}, then profile the new endpoints.':
    'O deploy 4.12 trouxe uma regressão no checkout: a latência p99 passou de 180 ms para 2,4 s, com 3,1% de erros.\nO pool saturado sugere {1|um padrão de query N+1 adicionado nesta versão}.\nSeveridade: {2|SEV-2}.\nPrimeira ação: {3|aumentar o limite do pool para 200 para aliviar a pressão}, depois fazer profiling dos novos endpoints.',
  'Root cause': 'Causa raiz',
  'Severity': 'Severidade',
  'First action': 'Primeira ação',
  'Pool exhaustion': 'Pool esgotado',
  'N+1 query': 'Query N+1',
  'Roll back': 'Fazer rollback',
  'Raise pool limit': 'Aumentar o pool',
  'Corvane 3 Max and Ilvane 2 Lite both roll back first, the safe call while the cause is unconfirmed. Raising the pool limit, as Dravik 70B suggests, can push the database harder and widen the outage.':
    'Corvane 3 Max e Ilvane 2 Lite começam pelo rollback, a escolha segura enquanto a causa não está confirmada. Aumentar o limite do pool, como sugere o Dravik 70B, pode sobrecarregar o banco e ampliar a queda.',

  // Preset 3
  'Schema advice': 'Modelagem de schema',
  'We are creating an orders table that will be sharded later. Should the primary key be UUIDv7 or a bigint identity column? Answer in under 80 words.':
    'Vamos criar uma tabela de pedidos que será dividida em shards depois. A chave primária deve ser UUIDv7 ou uma coluna bigint identity? Responda em menos de 80 palavras.',
  'Use {1|UUIDv7}. It is time-ordered, so inserts stay mostly sequential and {2|B-tree fragmentation stays low}, unlike random UUIDv4.\nIt costs {3|16 bytes in a native uuid column}, twice a bigint, but any shard can mint IDs without coordination, which is exactly what you need once the table splits.':
    'Use {1|UUIDv7}. Ele é ordenado no tempo, então as inserções seguem quase sequenciais e {2|a fragmentação da B-tree fica baixa}, ao contrário do UUIDv4 aleatório.\nCusta {3|16 bytes em uma coluna uuid nativa}, o dobro de um bigint, mas qualquer shard gera IDs sem coordenação, que é exatamente o que você precisa quando a tabela for dividida.',
  'Go with {1|UUIDv7}: globally unique, time-sortable and safe to generate in the app before the row exists.\nBecause values arrive in order, {2|index locality stays close to a bigint}.\nStorage is {3|16 bytes per key in a uuid column}. A bigint identity needs one central sequence, which fights sharding.':
    'Vá de {1|UUIDv7}: único globalmente, ordenável no tempo e seguro para gerar na aplicação antes de a linha existir.\nComo os valores chegam em ordem, {2|a localidade do índice fica próxima à de um bigint}.\nO armazenamento é de {3|16 bytes por chave em uma coluna uuid}. Um bigint identity depende de uma sequência central, o que atrapalha o sharding.',
  'Prefer a {1|bigint identity}: compact and fast to join.\nUUIDs of any version {2|scatter inserts across the index and fragment it}, and they take {3|36 bytes when stored as text}.\nWhen you shard, give each shard its own sequence range.':
    'Prefira um {1|bigint identity}: compacto e rápido em joins.\nUUIDs de qualquer versão {2|espalham as inserções pelo índice e o fragmentam}, e ocupam {3|36 bytes quando guardados como texto}.\nNa hora do sharding, dê a cada shard sua própria faixa de sequência.',
  'Recommended key': 'Chave recomendada',
  'Index impact': 'Impacto no índice',
  'Key size': 'Tamanho da chave',
  'Stays ordered': 'Segue ordenado',
  'Fragments': 'Fragmenta',
  '36 bytes as text': '36 bytes como texto',
  'A near tie. Corvane 3 Max and Ilvane 2 Lite agree on UUIDv7 and its 16-byte cost; Ilvane is tighter, Corvane explains the sharding trade-off better. Dravik 70B quotes a text-storage size that does not apply to a native uuid column.':
    'Quase um empate. Corvane 3 Max e Ilvane 2 Lite concordam no UUIDv7 e no custo de 16 bytes; o Ilvane é mais enxuto, o Corvane explica melhor o trade-off do sharding. O Dravik 70B cita um tamanho de armazenamento em texto que não vale para uma coluna uuid nativa.',
};
