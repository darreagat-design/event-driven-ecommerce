# Event-Driven E-commerce Demo

Mini demo backend-only basada en arquitectura event-driven con Node.js 20, Hono, RabbitMQ y SQLite.

## Servicios

- `order-service`: API HTTP (producer) que guarda órdenes y publica `order.created`.
- `notification-service`: consumer que procesa `order.created` para notificaciones.
- `analytics-service`: consumer que procesa `order.created` para analítica.
- `rabbitmq`: broker/event bus + UI de administración.

## Ejecutar

```bash
docker compose up --build
```

## Probar API

Crear orden:

```bash
curl -X POST http://localhost:8080/orders \
  -H "Content-Type: application/json" \
  -d '{"orderId":"A100","email":"cliente@demo.com","total":120.5}'
```

Crear orden sin `orderId` (autogenerado):

```bash
curl -X POST http://localhost:8080/orders \
  -H "Content-Type: application/json" \
  -d '{"email":"cliente@demo.com","total":99.9}'
```

Consultar orden:

```bash
curl http://localhost:8080/orders/A100
```

Ver logs de consumidores:

```bash
docker compose logs -f notification-service analytics-service
```

## RabbitMQ UI

- URL: `http://localhost:15672`
- Usuario: `guest`
- Password: `guest`

## Evidencia

- Video (Google Drive): `https://drive.google.com/file/d/1I7QIsFbDaso-f1GmvstkJqUUvJsIyMXU/view?usp=sharing`
- Repositorio GitHub: `https://github.com/darreagat-design/event-driven-ecommerce.git`

## Documentación

- Documento principal: `docs/brief.md`
