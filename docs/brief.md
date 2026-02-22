# Brief Arquitectura TI - Mini Demo Event-Driven E-commerce

## A1. Arquitectura aplicada al caso

**System of Record:** `order-service` + SQLite (`/data/orders.db`) mantiene la verdad de las órdenes.

**Sistemas satélite:**
- `notification-service` (comunicación al cliente)
- `analytics-service` (registro para analítica/BI)

**Flujo hacia BI:**
1. Cliente envía `POST /orders` al `order-service`.
2. `order-service` persiste la orden en SQLite.
3. `order-service` publica evento `order.created` en RabbitMQ (`orders.events`, topic).
4. Dos consumidores independientes reciben el mismo evento:
- `notification-service`
- `analytics-service`
5. `analytics-service` alimenta capa BI conceptual para reportería.

```mermaid
flowchart LR
    Cliente -->|POST /orders| OrderService
    OrderService -->|Guarda en SQLite| SQLiteDB[(SQLite DB)]
    OrderService -->|Publishes order.created| RabbitMQ[(RabbitMQ Exchange)]
    RabbitMQ -->|order.created| NotificationService
    RabbitMQ -->|order.created| AnalyticsService
    AnalyticsService -->|Datos agregados| BI[(BI / Reporting)]
```

## A2. Gobierno TI

**Roles:**
- Product Owner: prioriza capacidades y SLAs de negocio.
- Arquitecto TI: define patrón event-driven, contratos de eventos y versionamiento.
- Tech Lead: estándares de implementación y calidad técnica.
- DevOps/SRE: operación de contenedores, observabilidad y continuidad.
- Seguridad TI: controles de acceso, hardening y respuesta a incidentes.

**6 decisiones gobernadas:**
- Definición de mensaje canónico de `order.created`.
- Política de versionado de eventos (backward compatible).
- Estrategia de durabilidad (exchange/queues durables + ACK manual).
- Objetivos de disponibilidad y recuperación de RabbitMQ.
- Criterios de trazabilidad (correlation/orderId en logs).
- Umbrales y escalamiento de incidentes operacionales.

**5 políticas mínimas:**
- Gestión de cambios con revisión de código obligatoria.
- Gestión de secretos fuera de código fuente.
- Retención y rotación de logs operativos.
- Backups periódicos del volumen SQLite.
- Pruebas mínimas para contratos de API y eventos antes de despliegue.

## A3. Riesgo y seguridad (NIST CSF 2.0)

**Perfil actual:**
- Identificación de activos y flujos básicos.
- Protección y detección inicial basada en logs.
- Respuesta a incidentes reactiva y manual.

**Perfil objetivo:**
- Inventario formal de activos/dependencias.
- Controles preventivos y detectivos automatizados.
- Respuesta estandarizada con tiempos objetivo y evidencias.

**6 controles prioritarios:**
- Autenticación y control de acceso a RabbitMQ Management.
- Segmentación de red entre servicios internos.
- Validación estricta del payload de entrada en `POST /orders`.
- Escaneo de vulnerabilidades de imágenes Docker.
- Registro centralizado con alertas para errores de consumo/publicación.
- Respaldo y prueba de restauración de datos SQLite.

**Mini plan IR (3 pasos):**
1. Contener: aislar servicio afectado y preservar evidencia (logs/mensajes).
2. Erradicar y recuperar: corregir causa raíz, restaurar servicio y validar consumo/publicación.
3. Lecciones aprendidas: postmortem, acciones correctivas y actualización de controles.

## A4. Métricas

- **DORA - Lead Time for Changes:** tiempo desde commit a despliegue en ambiente demo.
  Cómo medir: timestamp de merge/commit vs inicio exitoso de `docker compose up --build` en entorno objetivo.

- **DORA - Change Failure Rate:** porcentaje de cambios que causan falla operativa.
  Cómo medir: despliegues con rollback/hotfix dividido por despliegues totales del periodo.

- **Operativa - Tiempo de publicación de evento:** latencia entre persistencia de orden y publish en RabbitMQ.
  Cómo medir: log con timestamps en `order-service` (insert time vs publish confirm).

- **Operativa - Éxito de consumo por servicio:** tasa de mensajes ACK sobre total recibido por cola.
  Cómo medir: contadores por consumidor (`ack_count` y `nack_count`) y porcentaje por ventana de tiempo.
