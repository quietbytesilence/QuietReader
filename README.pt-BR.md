# QuietReader 0.3.1

[English](README.md) · Português (Brasil)

Leitor EPUB local para Android 8.0 (API 26) ou superior. Projeto pessoal, sem bibliotecas de terceiros no APK e sem permissão INTERNET. A interface é executada no Android WebView do sistema, e o motor de EPUB é próprio, em Java e JavaScript. O APK usa Java nativo para importação, armazenamento, integração Android, backup e geração de imagens.

**Seus livros, no seu ritmo, com privacidade.**

Projeto de código aberto sob a licença MIT. Sem anúncios, rastreadores, conta obrigatória, assinatura ou acesso à rede. O idioma da interface pode ser escolhido em Configurações, entre português, inglês ou idioma do sistema.

## Uso

1. Abra o APK no Android. Autorize a instalação a partir da origem escolhida, se o sistema solicitar.
2. Abra o QuietReader e toque em Importar; selecione um EPUB sem DRM. Também pode abrir um EPUB compatível pelo menu Abrir com do gerenciador de arquivos.
3. Escolha entre adicionar uma cópia à biblioteca ou abrir temporariamente.
4. A leitura inicia em tela limpa, com fundo preto absoluto. Toque à direita/esquerda para avançar/voltar. Toque no centro para exibir/ocultar os controles. Com os controles visíveis, o contador mostra a página atual e o total global do livro (por exemplo, 64 de 128). A opção de gesto por deslize e os botões de volume ficam nos ajustes.
5. Pressione e selecione um trecho: copie, marque (16 cores, 3 estilos), escreva uma nota ou compartilhe como texto/PNG. Em Marcações é possível localizar, editar e exportar trechos em Markdown.
6. Na biblioteca, use o menu de cada livro para definir uma coleção ou removê-lo. O original não é alterado.
7. Em Configurações, crie um backup ZIP antes de desinstalar ou trocar de aparelho. A restauração adiciona livros ausentes, preserva entradas existentes e restaura ajustes do backup.

A tela permanece ligada por padrão durante a leitura, mesmo quando não há toques. Desative **Manter a tela ligada durante a leitura** nos ajustes para usar o tempo de bloqueio normal. Ao voltar à biblioteca ou colocar o app em segundo plano, o comportamento normal é restabelecido.

## Recursos e decisões

- EPUB 2/3 fluido, metadados, imagens comuns, sumário NAV/NCX, capítulos na ordem do spine, links internos, pesquisa, referências por capítulo e posição textual.
- Tipografia, tamanho, alinhamento, peso, margens e espaçamentos; temas AMOLED, branco, sépia, cinza, verde e customizado; importação de TTF/OTF; brilho independente.
- Biblioteca offline e cópias privadas, ordenação, filtro, backup, retomada e marcações. O progresso e o contador são baseados na paginação global do conteúdo. As seções são medidas em segundo plano, uma por vez, com as mesmas dimensões e tipografia do leitor. Durante o cálculo, o sinal ≈ indica uma estimativa; o total é refinado conforme as seções são medidas. As páginas são recalculadas ao mudar fonte, margens, espaçamentos ou dimensões da tela. Não correspondem necessariamente à numeração de uma edição impressa.
- Sem DRM, PDF, MOBI, layout fixo, scripts do livro, CSS do editor, áudio ou fórmulas complexas; tabelas e conteúdo interativo têm suporte limitado. A versão prioriza livros de texto corrido. Não há dicionário, TTS ou estatísticas avançadas nesta versão.
- Limites de importação: 150 MiB por EPUB, 12 MiB por seção e 30 MiB por imagem; citações PNG de até 3.000 caracteres, limitadas para legibilidade.
- Como o armazenamento é privado, uma desinstalação apaga a biblioteca. Exporte backup primeiro.
- Abrir como temporário não adiciona ao backup nem mantém o livro no catálogo.
- A interface, paginação e marcação foram testadas em Chromium com o bridge Android simulado. O parser foi testado na JVM com EPUB sintético. O contador global, o ajuste de fonte, a continuidade entre capítulos e a retomada também foram validados no teste simulado. O APK foi compilado e verificado com apksigner. Ainda não foi instalado em um dispositivo Android físico, e seleções nativas, compartilhamento e intents necessitam validação real.

## Compilar

Requisitos: SDK Android 35, build-tools 34 ou superior, JDK, zip e bash.

```bash
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
export BUILD_TOOLS="$ANDROID_HOME/build-tools/34.0.0"
./build.sh
```

Como alternativa a javac, defina ECJ_JAR com o caminho do Eclipse Compiler for Java (ECJ). O projeto foi compilado com ECJ, aapt2, D8, zipalign e apksigner.

A chave de assinatura local da primeira versão foi mantida para permitir atualizações preservando a biblioteca. O arquivo signing-key.jks não está no repositório GitHub e jamais deve ser publicado. Para atualizar sobre um APK já instalado, restaure a chave original de seu backup privado, indique KEYSTORE/KEY_ALIAS e informe KEY_PASSWORD ou digite a senha quando solicitada pelo script. Se não houver chave no caminho indicado, o script cria uma nova assinatura, incompatível com a versão já instalada. Guarde o backup da biblioteca e uma cópia segura da chave.

## Testes

- tests/sample.epub: EPUB sintético de teste, com conteúdo original.
- tests/EpubTest.java: valida título, ordem dos capítulos, sumário e âncoras, texto UTF-8 e normalização dos caminhos. Para rodar fora do Android: compile Epub.java e EpubTest.java com org.json (por exemplo, org.json:json:20240303) no classpath.
- tests/ui-test.js: Playwright/Chromium, usa um mock do bridge do Android. Execute com Node.js + playwright e CHROME_BIN apontando para Chromium/Chrome headless.
- tests/make-fixture.py: regenera a amostra.

## Documentação adicional

- [Instalação (PT-BR)](docs/INSTALLATION.pt-BR.md)
- [Política de privacidade (PT-BR)](PRIVACY.pt-BR.md)
- [Arquitetura e compilação (EN)](docs/ARCHITECTURE.md)
- [Contribuições (EN)](CONTRIBUTING.md)
- [Segurança (EN)](SECURITY.md)
- [Roadmap (EN)](docs/ROADMAP.md)
- [Licença MIT](LICENSE)
