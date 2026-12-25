# Minha cartela de bingo

Aplicação estática para cadastrar uma cartela por dispositivo, usando câmera ou galeria, revisar os números reconhecidos e marcar os sorteados.

## Publicar no GitHub Pages
1. Crie um repositório público no GitHub.
2. Envie `index.html`, `styles.css`, `app.js` e `README.md` para a raiz.
3. Abra **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**, branch `main` e pasta `/ (root)`.
5. Salve e aguarde o endereço publicado.

## Observação sobre o OCR
O reconhecimento usa Tesseract.js e exige internet para carregar a biblioteca e os dados de idioma. A foto precisa ser enquadrada na proporção aproximada 3:1. A primeira versão divide o recorte em 27 casas iguais; por isso, sempre confira e corrija os 15 números antes de confirmar. Depois de cadastrada, a marcação e o armazenamento local funcionam sem servidor. Cada navegador/dispositivo mantém sua própria cartela.