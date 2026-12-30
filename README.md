# Servidor Motor

Motor de perfis de compatibilidade e configuração de renderização para o Xbox Player (XP).

> Este projeto configura perfis de apresentação e capacidades. Não emula sistemas operacionais completos, não altera o hardware do dispositivo e não controla a infraestrutura do Xbox Cloud Gaming.

## Objetivos

- Catálogo extensível de perfis para celulares, tablets, computadores, TVs, handhelds e consoles.
- Seleção manual ou automática de perfil.
- Configuração validada de resolução, proporção, escala, taxa de quadros-alvo e qualidade adaptativa.
- API HTTP simples para clientes XP.
- Detecção conservadora de capacidades do cliente.
- Base segura para futuras integrações oficiais.

## Segurança

- Não solicitar, receber ou armazenar senhas Microsoft, cookies ou tokens de sessão do Xbox.
- A autenticação Microsoft não está implementada nesta versão. Uma futura integração deverá usar OAuth oficial, escopos mínimos, validação de state e armazenamento seguro de tokens.
- Os perfis são configurações de compatibilidade, não mecanismos para falsificar identidade de dispositivos nem contornar restrições de serviços.
- Não há promessa de duplicar FPS ou desempenho. Resultados dependem do dispositivo, rede, navegador e serviço de streaming.

## Requisitos

- Node.js 20 ou superior
- npm

## Executar

```bash
npm install
npm start
```

Por padrão, a API inicia em `http://localhost:3000`.

## Endpoints

- `GET /health` estado do servidor.
- `GET /api/devices` catálogo de perfis.
- `GET /api/devices/:id` detalhes de um perfil.
- `POST /api/profiles/select` selecionar um perfil.
- `POST /api/render-config/resolve` validar e resolver uma configuração de renderização.

## Estrutura

```text
src/
  server.js
  routes/
  engine/
  security/
profiles/
  phones.json
  tablets.json
  computers.json
  televisions.json
  handhelds.json
  consoles.json
  ultrawide.json
tests/
```

## Licença

A definir pelo mantenedor.
