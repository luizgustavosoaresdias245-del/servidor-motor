# Servidor Motor

Motor de perfis de compatibilidade e configuração de renderização para o Xbox Player (XP).

> O servidor oferece presets de compatibilidade e parâmetros para o cliente. Ele não emula sistemas operacionais completos, não altera o hardware e não controla a infraestrutura do Xbox Cloud Gaming.

## Recursos

- 22 perfis de dispositivos e formatos de tela.
- Perfis para Android, iOS/iPadOS, Windows, macOS, Linux, ChromeOS, SteamOS, webOS, Tizen, Android TV, Google TV, Fire OS e Xbox.
- Seleção manual e sugestão automática por classe de dispositivo.
- Resolução, escala, qualidade, FPS-alvo e modo adaptativo validados.
- API HTTP sem dependências de runtime.
- Testes automatizados com o test runner nativo do Node.js.

## Segurança e limites

- Não envie senhas Microsoft, cookies ou tokens de sessão para esta API.
- Login Microsoft não está implementado. Uma integração futura deverá usar OAuth oficial, validar state e usar somente APIs/escopos oficialmente suportados.
- Perfis são configurações de compatibilidade, não falsificação de identidade nem emulação completa de sistemas.
- FPS-alvo e bitrate são dicas de configuração. O servidor não consegue garantir 2x FPS ou aumentar a capacidade do serviço de streaming.

## Requisitos e execução

- Node.js 20 ou superior
- npm

```bash
npm install
npm test
npm start
```

Por padrão, a API escuta em `http://127.0.0.1:3000`. Configure `HOST=0.0.0.0` em hosts de nuvem e ajuste `PORT` conforme o provedor. O CORS permite por padrão `https://www.xbox.com`; defina `CORS_ORIGIN` com a origem exata do cliente XP, sem barra final. Várias origens podem ser separadas por vírgulas.

## API

- `GET /health` estado do servidor.
- `GET /api/devices` catálogo de perfis.
- `GET /api/devices/:id` detalhes de um perfil.
- `POST /api/profiles/select` selecionar por `profileId`.
- `POST /api/profiles/auto` sugerir perfil com base em `deviceClass`, `screenWidth`, `screenHeight` e `touch`.
- `POST /api/render-config/resolve` validar e resolver uma configuração. Aceita opcionalmente `profileId`.
- `GET /api/microsoft/status` informa que a autenticação Microsoft ainda não está habilitada.

### Exemplo

```bash
curl http://127.0.0.1:3000/api/devices
curl -X POST http://127.0.0.1:3000/api/profiles/select \
  -H "content-type: application/json" \
  -d '{"profileId":"steam-deck"}'
curl -X POST http://127.0.0.1:3000/api/render-config/resolve \
  -H "content-type: application/json" \
  -d '{"profileId":"android-phone","width":1920,"height":1080,"quality":"balanced","targetFps":60}'
```

## Estrutura

```text
src/
  server.js
  routes/
  engine/
  security/
profiles/
  catalog.json
tests/
```

## Licença

A definir pelo mantenedor.
