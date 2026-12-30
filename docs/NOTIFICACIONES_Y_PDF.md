# Notificaciones push, scouting y PDF de multas

## 1. Variables de entorno (Vercel → Settings → Environment Variables)

| Variable | Qué es |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Clave pública VAPID. **Debe existir ANTES del build** (se incrusta en la web). |
| `VAPID_PRIVATE_KEY` | Clave privada VAPID. Secreta. |
| `VAPID_SUBJECT` | `mailto:tu-correo@dominio.com` (opcional). |
| `CRON_SECRET` | Secreto de las tareas programadas (Vercel lo envía como `Authorization: Bearer …`). |

Generar las claves VAPID (una sola vez, en tu ordenador):

```
npx web-push generate-vapid-keys
```

Si cambias las claves VAPID, todas las suscripciones existentes dejan de valer
y cada persona debe volver a pulsar «Activar notificaciones».

## 2. Base de datos

El despliegue ejecuta `prisma db push`, que **solo añade** lo nuevo:
tablas `PushSubscription`, `NotificationLog`, `RivalScouting` y la columna
`WeeklyPlan.firstPublishedAt` (opcional). No borra ni modifica datos existentes.

## 3. Tareas programadas (`vercel.json`)

`/api/cron/notify` se lanza dos veces al día (07:00 y 08:00 UTC). Una de las dos
coincide siempre con las 09:00 de Madrid (verano o invierno); la ruta comprueba la
hora local y solo actúa a las 09:xx. Hace tres cosas:

1. Recordatorio de las actividades del día.
2. Si es día 1: aviso de multas pendientes del mes anterior.
3. Marca como «ya publicadas» las semanas visibles antes de existir este sistema.

Notas:
- En el plan **Hobby** de Vercel los cron se ejecutan una vez al día y pueden
  retrasarse hasta una hora dentro de la franja (el aviso llegaría entre las 09:00 y
  las 09:59). Con plan Pro la hora es exacta.
- Si el plan no admite las tres tareas programadas, usa un programador externo
  gratuito (p. ej. cron-job.org) que llame cada día a las 09:00 (Europe/Madrid) a
  `https://TU-DOMINIO/api/cron/notify` con la cabecera
  `Authorization: Bearer <CRON_SECRET>`.
- Prueba manual: `GET /api/cron/notify?force=1` con la misma cabecera ejecuta los
  avisos sin esperar a las 09:00 (los duplicados se evitan igualmente).

## 4. Activar en el móvil

- **Android (Chrome):** Más → Perfil personal → «Activar notificaciones» → Permitir.
- **iPhone (iOS 16.4 o superior):** abrir la web en Safari → Compartir →
  «Añadir a pantalla de inicio» → abrir la app desde el icono → Más → Perfil personal →
  «Activar notificaciones». En Safari normal (sin instalar) iOS no permite push.
- «Enviar prueba» manda una notificación solo a tus propios dispositivos
  (máximo una por minuto).

## 5. Qué se envía

| Evento | Destinatarios | Al pulsar |
|---|---|---|
| Primera publicación de una semana | Jugadores activos con cuenta | Planificación → esa semana |
| Día 1 del mes (09:00) | Quien tenga deuda real del mes anterior (jugadores y entrenadores) | Multas |
| PDF de un entrenamiento (subida nueva) | Jugadores activos con cuenta | La sesión (detalle del entrenamiento) |
| Lunes 09:00 (desde el 4/1/2027) | Jugadores del grupo de material de la semana | Planificación → esa semana |
| 09:00 de un día con actividad | Plantilla activa + entrenadores (cenas: los incluidos) | La actividad, o el día si hay varias |

## 6. Limitaciones conocidas

- «Enviado» significa que el servicio push aceptó el mensaje; no garantiza que el móvil
  lo haya mostrado (modo no molestar, ahorro de batería, etc.).
- Una semana que ya estuvo publicada y está oculta ahora, anterior a este sistema, puede
  generar UN aviso la primera vez que se vuelva a publicar.
- No se ha implementado el aviso de «convocatoria confirmada» (ver mensaje de entrega).
