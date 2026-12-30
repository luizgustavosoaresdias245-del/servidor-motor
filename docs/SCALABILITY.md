# Server Motor: operação e capacidade

## Proteções implementadas
- Limite do corpo de requisição configurável, padrão 16 KiB.
- Rate limit por IP para rotas de API e autenticação, padrão 180 requisições por 60 segundos.
- Tabela de rate limit limitada a 10.000 clientes.
- Timeouts HTTP, keep-alive, limite de requisições por socket e conexões simultâneas configuráveis.
- Validação de JSON e Content-Type, cabeçalhos de segurança, respostas sem cache e erros internos sem detalhes sensíveis.
- Encerramento gracioso em SIGTERM e SIGINT.

## Variáveis
| Variável | Padrão | Finalidade |
| --- | ---: | --- |
| HOST | 0.0.0.0 | Interface de escuta |
| PORT | 3000 | Porta HTTP |
| MAX_BODY_BYTES | 16384 | Tamanho máximo do corpo |
| RATE_LIMIT_MAX | 180 | Requisições por janela e IP |
| RATE_LIMIT_WINDOW_MS | 60000 | Janela do rate limit |
| RATE_LIMIT_MAX_CLIENTS | 10000 | Máximo de clientes mantidos em memória |
| REQUEST_TIMEOUT_MS | 30000 | Timeout de requisição |
| HEADERS_TIMEOUT_MS | 15000 | Timeout de cabeçalhos |
| KEEP_ALIVE_TIMEOUT_MS | 5000 | Keep-alive |
| MAX_REQUESTS_PER_SOCKET | 1000 | Requisições por socket |
| MAX_CONNECTIONS | 1000 | Conexões simultâneas no processo |

## Limites e escala
Essas proteções tornam uma instância mais resistente a picos, mas não oferecem capacidade ilimitada. O rate limiter é local ao processo e reinicia quando ele reinicia. O IP observado é o da conexão; não confie em X-Forwarded-For sem configurar um proxy confiável.

Para múltiplos processos ou réplicas, use rate limiting e sessões compartilhados (por exemplo, Redis), balanceador com health checks e métricas de CPU, memória, latência, erros e conexões. Ajuste cotas com métricas reais e faça testes de carga autorizados em staging. /health confirma apenas que o processo responde.

Os perfis do Motor ajustam preferências do cliente. Eles não aumentam a capacidade dos servidores Xbox Cloud Gaming nem garantem FPS, latência ou qualidade de streaming.
