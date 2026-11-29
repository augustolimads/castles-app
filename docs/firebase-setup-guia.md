# Guia de Setup do Firebase + Login Social (Google e Discord)

Este guia descreve como configurar o **Firebase Authentication**, **Cloud Firestore**, **Firebase Admin SDK** e o aplicativo **Discord OAuth2** para o **Castles App**.

---

## 1. Criar Projeto no Firebase Console

1. Acesse [https://console.firebase.google.com](https://console.firebase.google.com).
2. Clique em **Adicionar projeto** (ex.: `castles-app`).
3. Finalize a criação (Google Analytics é opcional).

---

## 2. Registrar o App Web (Credenciais do Cliente)

1. No menu lateral, clique em **Configurações do projeto** (ícone de engrenagem) → **Geral**.
2. Em **Seus aplicativos**, clique no ícone **Web (`</>`)** e dê um apelido (ex.: `castles-web`).
3. Copie os valores do objeto `firebaseConfig` para o `.env.local`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`

---

## 3. Ativar Firebase Authentication (Provedor Google)

1. No menu lateral, vá em **Criação → Authentication** e clique em **Vamos começar**.
2. Na aba **Sign-in method**, clique em **Google**.
3. Ative o provedor, escolha um e-mail de suporte do projeto e clique em **Salvar**.
4. Na aba **Settings → Authorized domains**:
   - `localhost` já vem autorizado por padrão.
   - Quando fizer deploy em produção (Vercel, etc.), adicione seu domínio de produção aqui.

---

## 4. Ativar Cloud Firestore e Aplicar Regras de Segurança

1. No menu lateral, vá em **Criação → Firestore Database** → **Criar banco de dados**.
2. Escolha a região mais próxima (ex.: `southamerica-east1` — São Paulo) e inicie no **modo de produção**.
3. Abra a aba **Regras** no Firestore Console.
4. Copie todo o conteúdo do arquivo [`firestore.rules`](../firestore.rules) na raiz deste repositório, cole no editor e clique em **Publicar**.

### Estrutura criada automaticamente pelo app
- `users/{uid}` — Perfil do usuário (`email`, `displayName`, `photoURL`, `providers`, `createdAt`, `lastSyncAt`)
- `users/{uid}/userData/{encodedKey}` — Dados sincronizados do `localStorage` (fichas, containers, kits, configurações)
- `users/{uid}/compendiumV2/{entryId}` — Entradas do Compendium v2

---

## 5. Gerar Service Account (Firebase Admin SDK)

Necessário para:
- Validar cookies de sessão (`__session`) nas API Routes do Compendium v2 (`/api/compendium-v2`).
- Gerar Custom Tokens e vincular contas no login com Discord (`/api/auth/discord/callback`).

1. No Firebase Console, vá em **Configurações do projeto** → **Contas de serviço**.
2. Clique em **Gerar nova chave privada** e baixe o arquivo `.json`.
3. Copie os 3 campos do JSON para o `.env.local`:
   - `project_id` → `FIREBASE_ADMIN_PROJECT_ID`
   - `client_email` → `FIREBASE_ADMIN_CLIENT_EMAIL`
   - `private_key` → `FIREBASE_ADMIN_PRIVATE_KEY` (mantenha entre aspas duplas com `\n` escapados em uma única linha)

> **Importante:** nunca faça commit do arquivo JSON nem do `.env.local` no Git.

---

## 6. Criar Aplicativo no Discord Developer Portal (Opcional — desabilitado na UI por enquanto)

1. Acesse [https://discord.com/developers/applications](https://discord.com/developers/applications).
2. Clique em **New Application**, dê um nome (ex.: `Castles App`) e salve.
3. No menu lateral, vá em **OAuth2**:
   - Copie o **Client ID** → `DISCORD_CLIENT_ID`
   - Clique em **Reset Secret** e copie o **Client Secret** → `DISCORD_CLIENT_SECRET`
4. Em **Redirects**, adicione as URLs de callback:
   - Desenvolvimento: `http://localhost:3000/api/auth/discord/callback`
   - Produção: `https://SEU-DOMINIO/api/auth/discord/callback`
5. Clique em **Save Changes**.

> **Vinculação automática de conta:** se o usuário entrar primeiro com Google e depois com Discord usando o mesmo e-mail verificado, o backend vincula automaticamente à mesma conta Firebase (`uid`), preservando as mesmas fichas e compêndio.

---

## 7. Configurar `.env.local`

Crie ou atualize o arquivo `.env.local` na raiz do projeto:

```env
# Firebase Client (browser)
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=seu-projeto.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=seu-projeto
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=seu-projeto.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef

# Firebase Admin (apenas servidor)
FIREBASE_ADMIN_PROJECT_ID=seu-projeto
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxxxx@seu-projeto.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nSUA_CHAVE_AQUI\n-----END PRIVATE KEY-----\n"

# Discord OAuth2 (opcional — apenas se habilitar login com Discord no futuro)
# DISCORD_CLIENT_ID=123456789012345678
# DISCORD_CLIENT_SECRET=seu_client_secret

# Feature flag de sincronização na nuvem (v1: false por padrão)
NEXT_PUBLIC_ENABLE_CLOUD_SYNC=false

# E-mails de administradores do Compendium (separados por vírgula, apenas servidor)
ADMIN_EMAILS=seu-email@gmail.com
```

Para popular o catálogo global do Compendium no Firestore com os dados iniciais do projeto (limpando registros anteriores do compêndio):

```bash
npm run seed:compendium
```

Após preencher o `.env.local`, reinicie o servidor de desenvolvimento:

```bash
npm run dev
```

---

## Checklist de Verificação

- [ ] Provedor **Google** ativado em **Authentication → Sign-in method**
- [ ] **Cloud Firestore** criado e regras de `firestore.rules` publicadas
- [ ] Service Account configurada em `FIREBASE_ADMIN_*`
- [ ] Login com **Google** funcionando em `http://localhost:3000`
- [ ] Criação/listagem de itens em `/compendium` funcionando autenticado
