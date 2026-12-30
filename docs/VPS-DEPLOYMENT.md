# Implantação do Servidor Motor em VPS

Este guia publica o Motor atrás do Caddy, com HTTPS automático e Redis persistente. O Docker Compose mantém Redis e aplicação em redes privadas; somente as portas 80 e 443 do Caddy ficam públicas.

## Requisitos

- VPS Linux 64-bit (Ubuntu 24.04 LTS recomendado), com acesso administrativo.
- Docker Engine e Docker Compose plugin instalados a partir da documentação oficial: https://docs.docker.com/engine/install/
- Um domínio ou subdomínio apontando por DNS A para o IPv4 da VPS e, se houver, AAAA para o IPv6 correto.
- Portas TCP 80 e 443 liberadas no firewall e no provedor. UDP 443 é opcional para HTTP/3.
- Recursos de CPU/RAM/disco dimensionados e monitorados. Comece pequeno e meça antes de escalar.

## 1. Preparar a VPS

Conecte-se à VPS pelo terminal usando sua conta administrativa. Atualize o sistema e instale Docker seguindo o guia oficial acima. Não publique a porta 3000 nem a 6379 na internet.

## 2. Baixar o projeto

```bash
git clone https://github.com/luizgustavosoaresdias245-del/servidor-motor.git
cd servidor-motor
```

## 3. Configurar segredos e domínio

```bash
cp deploy/.env.vps.example .env
nano .env
```

Altere DOMAIN para seu domínio real e REDIS_PASSWORD para uma senha forte gerada na VPS, por exemplo:

```bash
openssl rand -hex 32
```

Cole o resultado em REDIS_PASSWORD. Não compartilhe o arquivo .env, não o envie ao GitHub e não coloque senhas, tokens ou cookies Microsoft/Xbox nele. Configure CORS_ORIGIN com as origens web reais que chamarão a API, separadas por vírgula. Não inclua curingas.

## 4. Validar e iniciar

```bash
docker compose config
docker compose up -d --build
docker compose ps
```

Acompanhe os logs:

```bash
docker compose logs -f motor
docker compose logs -f caddy
```

O Caddy solicitará e renovará certificados TLS automaticamente quando DNS e portas estiverem corretos.

## 5. Verificar o serviço

Substitua o domínio pelo configurado:

```bash
curl -i https://SEU_DOMINIO/health
curl -i https://SEU_DOMINIO/ready
```

/health verifica se o processo responde. /ready indica se o processo está pronto e se o rate limiter Redis está disponível. Em produção, REDIS_URL é obrigatório; sem Redis, o Motor não inicia.

## 6. Operação

Atualizar para a versão mais recente:

```bash
git pull
docker compose up -d --build
```

Ver estado e consumo:

```bash
docker compose ps
docker stats
docker compose logs --tail=200 motor
```

Parar:

```bash
docker compose down
```

Os dados persistentes do Redis ficam no volume Docker redis_data. Antes de manutenção, configure backups adequados e teste a restauração. Não use `docker compose down -v` em produção, pois isso remove volumes.

## Segurança e escala

- Mantenha sistema, Docker e imagens atualizados; restrinja SSH por firewall/chave e não exponha Redis.
- Use firewall para permitir publicamente apenas SSH administrativo, TCP 80 e TCP 443; UDP 443 é opcional.
- Configure monitoramento externo, alertas, backups e política de atualização/rollback.
- O rate limit atual é 180 requisições por IP por janela de 60 segundos. Usuários atrás de NAT/rede móvel podem compartilhar IP; revise isso com métricas antes de aumentar.
- Uma única VPS é um ponto único de falha. Para alta disponibilidade e 300 mil usuários, será necessário balanceador, múltiplas réplicas, Redis gerenciado/HA, observabilidade e testes de carga graduais.
- Não exponha diretamente a API de autenticação nem armazene credenciais, cookies ou tokens Microsoft/Xbox no Motor.
- Não rode testes de carga agressivos em produção nem contra Xbox/Microsoft. Faça testes sintéticos graduais em ambiente controlado.

## Limites desta preparação

Os arquivos automatizam a montagem dos containers, mas não criam VPS, DNS, firewall, conta de hospedagem, backups ou monitoramento. A capacidade para 300 mil usuários não está garantida: depende da infraestrutura e de medições reais.


## Teste temporário de upload de vídeo (20 MiB)

O endpoint de teste é desativado por padrão. Para habilitá-lo temporariamente na VPS, edite o arquivo `.env` (nunca o envie ao GitHub):

```bash
openssl rand -hex 32
```

Use o valor gerado em `TEST_UPLOAD_TOKEN` e defina `ENABLE_TEST_UPLOAD=true`. Recrie o serviço:

```bash
docker compose up -d --build motor
```

O endpoint aceita somente `PUT /api/test-upload`, com `Content-Type: video/mp4`, `video/webm` ou `video/quicktime`, e cabeçalho `Authorization: Bearer SEU_TOKEN`. O limite é 20 MiB (20 × 1024 × 1024 bytes). O arquivo fica em diretório temporário privado dentro do container, não é servido publicamente e é apagado após 15 minutos. A resposta informa o ID e o tamanho recebido.

Exemplo com um arquivo de teste próprio:

```bash
curl -i -X PUT "https://SEU_DOMINIO/api/test-upload" \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: video/mp4" \
  --data-binary "@video-teste.mp4"
```

Desative imediatamente após o teste, definindo `ENABLE_TEST_UPLOAD=false` e recriando o serviço. Não envie vídeos sensíveis ou credenciais. Este endpoint mede o recebimento HTTP, não transcodifica nem reproduz o vídeo.
