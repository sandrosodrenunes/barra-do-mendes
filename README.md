# Barra do Mendes Online · Enquetes

Código do [site de enquetes](https://www.barradomendes.com/) restaurado a partir da versão 34 do ChatGPT Sites.

## Rodar localmente

Na raiz do repositório, execute `python3 -m http.server 8000 --directory dist` e acesse http://localhost:8000.

## Estrutura

- `dist/index.html` e `dist/style.css` definem a página inicial.
- `dist/content.js` contém o conteúdo apresentado na home.
- `dist/app.js`, `dist/access.js` e `dist/session.js` cuidam da interface, do acesso e da sessão.
- `dist/supabase.js` integra as enquetes e o acesso ao Supabase. Para usar outro projeto, configure a URL e a chave publicável do seu projeto. A versão restaurada aponta para o backend da versão publicada.
- `supabase/migrations/` contém o esquema e as políticas das enquetes para preparar uma instância nova em ordem cronológica.

O domínio continua hospedado no ChatGPT Sites. Alterações nesta branch do GitHub não publicam automaticamente no domínio.
