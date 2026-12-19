# Validação da versão 0.3.1

- APK: compilado para Android (minSdk 26, targetSdk 34) e verificado com assinatura APK v2/v3.
- Parser EPUB: metadados, spine, sumário EPUB3, âncora, UTF-8 e normalização de caminho — aprovados na v0.1.0; teste repetido na v0.2.0.
- UI no Chromium com bridge Android simulado (412 × 915): paginação, tela limpa inicial, toque direito/esquerdo/central, tema sépia, ocultação de controles, seleção de texto, sublinhado com cor e nota, renderização de marcação, pesquisa e salto de capítulo, marcador de página, retorno à biblioteca, retomada — aprovados.
- Contagem global: livro com 15 + 2 páginas apresentou `1 de 17`, avanço para `2 de 17`, continuação na página 16 ao alcançar o segundo capítulo, recálculo ao aumentar a fonte e restauração da contagem ao retornar à fonte anterior — aprovados.
- Contador oculto na tela limpa e visível nos controles — aprovado.
- Nenhum erro JavaScript não tratado durante o teste automatizado.
- Não validado em Android físico: abertura pelo gerenciador de arquivos, compartilhamento PNG, seleção nativa, backup/restauração e diferenças de WebView/dispositivos.

- Language selector: tested both English and Brazilian Portuguese, including switching without losing the library or reading settings. Both language test suites passed.

- Tela ligada: testes simulados em português e inglês confirmaram ativação por padrão durante leitura, opção de desligar e desativação ao retornar à biblioteca. A flag nativa foi compilada; o teste de inatividade no aparelho ainda precisa ser realizado.
