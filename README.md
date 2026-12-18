# AeroLog — Gestão de aeronaves

Aplicação local para cadastrar, consultar, editar e deletar aeronaves.

## Executar

Requer Node.js 18 ou superior. Não há dependências externas.

```sh
npm start
```

Abra `http://localhost:3000`. Os registros são gerenciados pelo módulo `database.js` e persistidos em `data/aircraft.json`, criado automaticamente na primeira gravação.

No GitHub Pages e em outras hospedagens estáticas, onde o servidor Node.js não pode executar, o mesmo módulo usa o armazenamento do navegador como fallback. Nesse modo os dados ficam apenas no navegador e dispositivo usados.

As páginas Dashboard, Aeronaves, Cadastro, Edição e Detalhes usam rotas hash; assim, atualizar o navegador mantém a página atual. As mensagens de resultado ficam na sessão atual.
