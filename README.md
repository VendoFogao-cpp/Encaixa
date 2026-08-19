# Encaixa

Plataforma de cadastro e match entre **freelancers** e **empresas**, com login, KYC básico (CPF/idade), aceite de LGPD, perfis com fotos/links e fluxo de interesse mútuo (a empresa só libera o contato depois de aceitar o interesse do freelancer).

## Stack

- Node.js + Express
- SQLite via `better-sqlite3` (arquivo local, sem precisar instalar banco separado)
- Sessão de login com `express-session` + senha com `bcryptjs`
- Upload de fotos com `multer`
- Views renderizadas no servidor com `EJS`

## Como rodar

```bash
cd encaixa-app
npm install
cp .env.example .env   # ajuste o SESSION_SECRET se quiser
npm start               # ou: npm run dev (reinicia sozinho ao salvar)
```

Acesse `http://localhost:3000`. O banco SQLite é criado automaticamente em `data/encaixa.db` na primeira execução.

## Fluxo da aplicação

1. **Cadastro** (`/cadastro`): coleta dados pessoais (nome, sobrenome, CPF, idade, endereço, número), dados de conta (e-mail com confirmação, senha com confirmação) e aceite obrigatório dos termos da LGPD. Depois, o dado específico do tipo de conta (freelancer ou empresa).
2. **Login** (`/login`): autenticação por e-mail/senha.
3. **Página inicial do freelancer** (`/empresas`): lista **apenas empresas com vaga ativa**, mostrando cargo, descrição e status.
4. **Página inicial da empresa** (`/freelancers`): lista **apenas freelancers ativos (disponíveis)**.
5. **Perfil do freelancer** (`/freelancers/:id`): nome, foto, habilidades, experiências anteriores, carga horária disponível, redes sociais.
6. **Perfil da empresa** (`/empresas/:id`): fotos do local, descrição da vaga, habilidades buscadas, redes sociais.
7. **Interesse**: o freelancer clica em "Tenho interesse" na vaga de uma empresa → gera um registro `pendente`.
8. A empresa vê os pedidos em **"Interesses recebidos"** e pode **aceitar** ou **recusar**.
9. Quando aceito, **o contato é liberado para os dois lados** (na página de perfil de cada um).
10. Cada usuário pode ativar/inativar seu próprio perfil (freelancer = disponibilidade; empresa = vaga) pelo botão no topo do site.

## Estrutura

```
encaixa-app/
├── server.js                  # ponto de entrada
├── src/
│   ├── db.js                  # schema SQLite + migrações defensivas
│   ├── middleware/auth.js     # requireAuth, requireTipo, redirectIfAuth
│   ├── routes/
│   │   ├── auth.routes.js         # cadastro, login, logout
│   │   ├── perfil.routes.js       # editar perfil, upload de fotos, ativar/inativar
│   │   ├── empresas.routes.js     # listagem e perfil de empresas
│   │   ├── freelancers.routes.js  # listagem e perfil de freelancers
│   │   └── interesses.routes.js   # demonstrar interesse, aceitar, recusar
│   └── utils/cpf.js           # validação de dígito verificador de CPF
├── views/                     # EJS
├── public/css/style.css
└── data/encaixa.db            # criado automaticamente
```

## Pontos de atenção antes de colocar em produção

Este projeto foi feito para rodar localmente/em desenvolvimento. Para produção, vale revisar:

- **Sessões**: por padrão usam armazenamento em memória (`express-session` sem `store` configurado). Isso reinicia todas as sessões quando o servidor reinicia e não escala com múltiplas instâncias. Para produção, use um store como `connect-sqlite3` ou Redis.
- **HTTPS**: em produção, configure `cookie.secure = true` no `express-session` (exige HTTPS) e sirva o site atrás de HTTPS.
- **CPF**: é armazenado em texto simples no banco. Se isso for para produção real, considere criptografar esse campo em repouso e revisar como esse dado sensível é tratado conforme a LGPD (finalidade, retenção, exclusão a pedido do titular).
- **Rate limiting**: não há limite de tentativas de login — vale adicionar (ex: `express-rate-limit`) para reduzir força bruta.
- **Backups**: `data/encaixa.db` é um arquivo único; garanta backup se for usar dados reais.
#Sitezin-dos-cria
#Encaixa
#Encaixa
# Sitezin-dos-cria
# Encaixa
