# Guia do Acorde no GitHub Pages + Nuvem Google (Firebase)

O **Acorde** já está publicado no GitHub e configurado no **GitHub Pages**:

- **Repositório no GitHub:** https://github.com/enyosaldanha26/app-professor
- **Link do App (celular e computador):** https://enyosaldanha26.github.io/app-professor/

A publicação está configurada pela branch **`main`** na pasta **`/docs`** (com `public/.nojekyll`).

> **Por que usar o Firebase junto com o GitHub Pages?**
> O GitHub Pages hospeda o site gratuitamente, mas não guarda um banco de dados privado por usuário. Conectando o **Firebase** (do próprio Google), você entra com sua conta Google e todos os seus alunos, músicas e históricos ficam salvos na nuvem — mesmo se você formatar ou trocar de celular.

---

## Parte 1 — Criar o banco gratuito no Firebase (leva ~3 minutos)

1. Acesse [console.firebase.google.com](https://console.firebase.google.com) com sua conta Google.
2. Clique em **Criar um projeto** (ex: `acorde-aulas`) e avance até concluir.
3. No menu lateral esquerdo, entre em **Criação → Authentication**:
   - Clique em **Vamos começar**.
   - Na aba **Sign-in method**, clique em **Google**, ative a chave, escolha seu e-mail de suporte e clique em **Salvar**.
4. Ainda em **Authentication → Settings (Configurações) → Domínios autorizados**:
   - Clique em **Adicionar domínio** e informe exatamente:
     `enyosaldanha26.github.io`
   - Salve.
5. No menu lateral esquerdo, entre em **Criação → Firestore Database**:
   - Clique em **Criar banco de dados**.
   - Escolha uma região (ex: `southamerica-east1` - São Paulo) e inicie em **modo de produção**.
   - Vá na aba **Regras (Rules)** e cole exatamente as regras abaixo para garantir que apenas a **sua conta autenticada** possa ler e gravar os seus dados:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

   - Clique em **Publicar**.

6. No menu lateral, clique na engrenagem ao lado de **Visão geral do projeto → Configurações do projeto**:
   - Role até **Seus apps** e clique no ícone **Web (`</>`)**.
   - Dê um apelido (ex: `Acorde Web`) e clique em **Registrar app**.
   - Copie o bloco `firebaseConfig` que aparece na tela (com `apiKey`, `authDomain`, `projectId`, `appId`, etc.).

---

## Parte 2 — Conectar suas chaves no App

1. Abra o app no celular ou computador: https://enyosaldanha26.github.io/app-professor/
2. Toque em **Entrar com Google (Configurar Nuvem)**.
3. Cole o bloco `firebaseConfig` copiado do Firebase Console e clique em **Salvar configuração**.
4. Toque em **Entrar com Google** e escolha sua conta!

*(Se quiser que já fique pré-configurado no build para abrir em outros aparelhos sem colar novamente, você também pode criar um arquivo `.env` local baseado em `.env.example`, rodar `npm.cmd run build` para atualizar a pasta `docs/` e enviar o commit pelo GitHub Desktop — tomando cuidado para não colocar chaves secretas privadas se o repositório for público; no caso do Firebase Web, a `apiKey` é pública por padrão e a segurança é garantida pelas Regras do Firestore acima.)*

---

## Parte 3 — Instalar no celular como App (tela inicial)

- **Android (Chrome):** abra https://enyosaldanha26.github.io/app-professor/, toque no menu `⋮` e escolha **Adicionar à tela inicial** (ou **Instalar aplicativo**).
- **iPhone / iPad (Safari):** abra https://enyosaldanha26.github.io/app-professor/, toque no botão **Compartilhar** (quadrado com seta para cima) e escolha **Adicionar à Tela de Início**.

---

## Como atualizar o site no futuro

Sempre que fizer alterações no código em `src/`:
1. Gere os arquivos atualizados na pasta `docs/` rodando:
   ```powershell
   npm.cmd run build
   ```
2. Faça o commit e o push para a branch `main` (pelo GitHub Desktop ou terminal). O GitHub Pages atualizará automaticamente em alguns segundos.
