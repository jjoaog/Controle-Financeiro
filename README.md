# MEI Caixa

App (PWA) para MEI controlar receitas e despesas, guardar fotos de comprovantes e organizar os números do imposto de renda. Os dados ficam no Supabase (nuvem, plano gratuito), com login, e aparecem no celular e no PC.

## 1. Criar o banco no Supabase

1. Crie uma conta em https://supabase.com e clique em **New project**. Dê um nome, crie uma senha do banco (guarde-a) e escolha a região mais próxima de você (South America, São Paulo, se aparecer).
2. No menu lateral abra **SQL Editor**, cole todo o conteúdo do arquivo `supabase/setup.sql` e clique em **Run**. Isso cria a tabela, as regras de segurança e o depósito privado das fotos.
3. Abra **Authentication > Users > Add user > Create new user**. Informe seu e-mail e uma senha e marque **Auto Confirm User**. É com ela que você entra no app.
4. Em **Authentication**, nas configurações de acesso (Sign In / Providers), **desligue a opção de permitir novos cadastros** ("Allow new users to sign up"). Assim ninguém consegue criar conta sozinho; novos usuários só entram se você os adicionar no passo 3.
5. Abra **Project Settings > API** (ou o botão **Connect**) e copie o **Project URL** e a **chave pública** (chamada "anon" ou "publishable key", conforme a versão do painel). Nunca use a chave "service_role" no app.

## 2. Rodar no seu computador

Precisa do [Node.js](https://nodejs.org) (versão LTS).

```bash
cp .env.example .env     # no Windows: copy .env.example .env
# abra o arquivo .env e cole o Project URL e a chave pública
npm install
npm run dev
```

## 3. Testar como app instalável

```bash
npm run build
npm run preview
```

## 4. Publicar

Gere a pasta `dist` com `npm run build` e publique só ela (Cloudflare Pages, Netlify ou Vercel). **Cadastre as duas variáveis** `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` nas configurações da hospedagem, porque elas entram no momento do build. Se publicar ligando a um repositório, use um repositório privado e não envie o arquivo `.env`.

## 5. Instalar

- **Android:** abra o endereço no Chrome, toque no menu (⋮) e em "Instalar app".
- **PC:** no Chrome ou Edge, clique no ícone de instalar na barra de endereço.

## Importar os dados da versão antiga (só no aparelho)

Na versão antiga, abra a aba **Backup** e baixe o backup. Na versão nova, entre com seu login, abra **Backup > Restaurar ou importar backup** e escolha o arquivo.

## Cuidados

- **Segurança:** a chave pública pode ficar no código; quem protege os dados são as regras (RLS) do `setup.sql`. Cada usuário só vê os próprios lançamentos e fotos.
- **Plano gratuito:** o projeto pausa após cerca de uma semana sem uso (o primeiro acesso depois disso é lento) e não faz backup automático. Use o app ao menos uma vez por semana e baixe backups de vez em quando.
- **Sem internet:** nesta versão o app precisa de internet para ler e gravar. Sem conexão ele avisa.
- **Esqueceu a senha:** redefina em Authentication > Users, no painel do Supabase.

## Onde ajustar as regras fiscais

`src/lib.js`: limite anual do MEI, percentuais por atividade e categorias. Confira esses valores com a Receita Federal ou um contador.
