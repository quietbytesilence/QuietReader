# Changelog / Histórico de versões

## @JavascriptInterface public void readMode(boolean mode,boolean hide,boolean volume,boolean keepScreenOn){
            runOnUiThread(()->{
                reading=mode;hidden=hide;volumeKeys=volume;
                // Keep the visible reading window awake without a wake lock or additional permission.
                if(mode&&keepScreenOn)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                applyImmersive();
            });
        } — 18 December 2026

- Keep the screen awake during visible reading, enabled by default with an optional setting.
- Restore the ordinary system screen timeout on leaving the reader or disabling the option; no wake-lock permission needed.


## 0.3.0 — 18 December 2026

- Bilingual English and Brazilian Portuguese interface with a language selector and system-language mode.
- Open-source project documentation, privacy statement, installation guide, contribution and security policies, and MIT license.
- Same package ID and signing identity; book data and annotations retained.
- English and Portuguese UI regression tests.

## 0.2.0 — 18/12/2026

- Contador global de páginas no formato `64 de 128`, exibido junto aos controles.
- Medição incremental das seções em uma área de paginação invisível, sem bloquear o leitor durante todo o cálculo.
- Estimativa provisória identificada pelo sinal ≈ quando ainda faltam seções a medir.
- Recálculo ao mudar tipografia, margens, espaçamentos ou tamanho da tela.
- Progresso percentual e cursor de navegação alinhados à contagem global.
- Preservação do identificador Android e da assinatura da versão anterior.
- Testes automatizados adicionais de paginação, fonte e transição entre capítulos.

## 0.1.0 — 18/12/2026

- Biblioteca EPUB local, importação Android, leitura paginada, temas, ajustes tipográficos.
- Marcações, notas, sumário, pesquisa, marcadores, citações PNG e backup local.
- Primeiro APK assinado e verificado.
