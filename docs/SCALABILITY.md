# Server Motor: operação e capacidade

## Objetivo de escala
O serviço foi preparado para execução horizontal: várias réplicas stateless atrás de um balanceador, com rate limiting compartilhado no Redis. **300.000 usuários cadastrados ou ativos não significam 300.000 requisições simultâneas.** A capacidade real depende da taxa de requisições, duração das conexões, CPU, memória, rede, Redis, balanceador e limites do provedor.

Nenhum número de usuários é garantido sem um ambiente de produção dimensionado e testes de carga representativos.

## Proteções no processo
- Limite configurável do corpo de requisição, padrão 16 KiB.
- Rate limit por IP, padrão 180 requisições por janela de 60 segundos.
- Em produção, REDIS_URL é obrigatório para compartilhar o limite entre réplicas. Sem Redis, o processo não inicia em NODE_ENV=production.
- Em desenvolvimento, o limitador local em memória continua disponível.
- Timeouts HTTP, keep-alive, limite de requisições por socket e conexões simultâneas configuráveis.
- Validação de JSON e Content-Type, cabeçalhos de segurança e encerramento gracioso.

## Arquitetura recomendada para 300 mil usuários
1. Balanceador L7 gerenciado com TLS, health checks, limites de conexão e proteção contra abuso.
2. Múltiplas réplicas Node.js sem estado local de sessão, implantadas em pelo menos duas zonas quando disponíveis.
3. Redis gerenciado, com alta disponibilidade, autenticação, TLS, monitoramento e capacidade dimensionada para a taxa de comandos do rate limit.
4. Banco de dados gerenciado para dados persistentes de contas XP e benefícios, com pool de conexões e backups. Não armazene credenciais, cookies ou tokens do Xbox.
5. CDN para conteúdo estático; o backend não deve servir assets pesados.
6. Observabilidade: métricas de requisições, p50/p95/p99, 4xx/5xx, CPU, memória, event loop, sockets, Redis e saturação do pool.
7. Autoscaling por métricas, com limites máximos e política de backpressure. Configurar alertas e procedimento de rollback.

## Variáveis
| Variável | Padrão | Finalidade |
| --- | ---: | --- |
| HOST | 0.0.0.0 | Interface de escuta |
| PORT | 3000 | Porta HTTP |
| CORS_ORIGIN | https://www.xbox.com | Origens permitidas |
| MAX_BODY_BYTES | 16384 | Tamanho máximo do corpo |
| RATE_LIMIT_MAX | 180 | Requisições por janela e IP |
| RATE_LIMIT_WINDOW_MS | 60000 | Janela do rate limit |
| RATE_LIMIT_MAX_CLIENTS | 10000 | Máximo local, apenas desenvolvimento |
| REDIS_URL | vazio | Obrigatório em produção |
| REQUEST_TIMEOUT_MS | 30000 | Timeout de requisição |
| HEADERS_TIMEOUT_MS | 15000 | Timeout de cabeçalhos |
| KEEP_ALIVE_TIMEOUT_MS | 5000 | Keep-alive |
| MAX_REQUESTS_PER_SOCKET | 1000 | Requisições por socket |
| MAX_CONNECTIONS | 1000 | Conexões simultâneas por processo |

## Health checks
- GET /health: liveness do processo.
- GET /ready: readiness básica do processo e indicação do modo de rate limit.
Configure o balanceador para retirar réplicas que falharem nos health checks. Para uma readiness completa, monitore também Redis e dependências externas no ambiente de implantação.

## Testes de capacidade antes do lançamento
Faça testes autorizados em staging com tráfego sintético e dados fictícios. Aumente gradualmente a concorrência, monitore latência p95/p99, erros, CPU, memória, event loop, conexões e Redis. Defina critérios de parada e nunca execute teste de estresse contra Xbox/Microsoft ou serviços de terceiros.

## Limites
O rate limiter Redis usa uma janela fixa e uma chave por IP. Em redes móveis ou NAT, muitos usuários podem compartilhar IP; ajuste a política com métricas e, se necessário, adote quotas por conta XP autenticada sem usar identidade ou sessão Xbox. O IP deve ser obtido do socket ou de proxy explicitamente confiável, nunca de X-Forwarded-For arbitrário.

Os perfis do Motor ajustam preferências do cliente. Eles não aumentam a capacidade dos servidores Xbox Cloud Gaming nem garantem FPS, latência ou qualidade de streaming.
