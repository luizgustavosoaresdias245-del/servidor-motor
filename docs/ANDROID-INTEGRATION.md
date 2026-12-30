# Integração do Xbox Player com o Servidor Motor

Este documento define a integração para reconstruir o cliente Android do Xbox Player (XP) sem depender do APK antigo.

## Arquitetura

- **WebView Xbox:** continua abrindo a experiência oficial do Xbox Cloud Gaming e mantém o login Microsoft dentro do fluxo oficial.
- **Conta XP:** autenticação própria do Xbox Player, separada da conta Microsoft.
- **Servidor Motor:** fornece perfis de compatibilidade e configurações de renderização. Futuramente poderá fornecer dados do XP Benefits Pass depois que essa API e seu armazenamento forem implementados.

O cliente nunca deve extrair, copiar ou enviar cookies, tokens ou senhas da WebView Xbox ao Servidor Motor. O Servidor Motor não confirma se a sessão Xbox está conectada.

## Estado atual

O repositório contém uma API Node.js para dispositivos, perfis, configuração de renderização e rotas opcionais de autenticação Microsoft. Ainda não contém o projeto Android, nem uma API completa de conta XP, missões, pontos ou níveis. O APK compilado não substitui o código-fonte Android necessário para uma integração sustentável.

## Fluxo recomendado no Android

1. Iniciar a WebView com o endereço oficial do Xbox Cloud Gaming.
2. Deixar o usuário entrar pela interface oficial da Microsoft dentro da WebView.
3. Em paralelo, autenticar a conta XP pelo sistema próprio do XP, sem solicitar a senha Microsoft.
4. Detectar capacidades locais do dispositivo (classe, resolução e suporte a toque).
5. Enviar essas capacidades a `POST /api/profiles/hybrid` usando HTTPS.
6. Validar a resposta e aplicar apenas as opções suportadas pelo dispositivo.
7. Continuar usando a WebView para a experiência Xbox. Se a API estiver indisponível, usar configurações locais seguras como fallback.

## Exemplo de solicitação

```http
POST /api/profiles/hybrid
Content-Type: application/json
```

```json
{
  "deviceClass": "phone",
  "screenWidth": 1080,
  "screenHeight": 2400,
  "touch": true
}
```

A resposta contém `selectedProfile`, `recommendedProfileId` e `availableProfiles`. Mostre as alternativas ao usuário e permita escolher uma delas. Para confirmar uma escolha, repita a chamada incluindo `profileId`. O servidor rejeita perfis de outra classe de dispositivo.

## Regras de segurança

- Usar somente uma origem HTTPS de produção configurada pelo responsável pela implantação.
- Não incluir segredos de servidor, client secrets, tokens administrativos ou credenciais Microsoft no APK.
- Não interceptar formulários de login nem ler cookies ou tokens da WebView.
- Não tratar a seleção de perfil como autenticação Xbox.
- Não registrar senhas, tokens, cookies ou dados pessoais em logs.
- Usar timeouts, tratamento de erros e fallback local.
- A autenticação Microsoft já existente no backend é opcional e separada do login Xbox dentro da WebView.

## Próxima etapa técnica

Para gerar o cliente Android de verdade, será necessário recriar um projeto Android (por exemplo, Kotlin + AndroidX WebKit) e implementar nele a WebView, a conta XP e um cliente HTTP para esta API. O código-fonte antigo do APK não está disponível neste repositório, então esta documentação não afirma que o APK foi alterado.
