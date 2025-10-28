# Reglas de Desarrollo - Sora Scheduler

## 🚫 NUNCA MOCKS

**NUNCA uses mocks, stubs, simulaciones o datos falsos en ninguna implementación.**

- Siempre implementa las integraciones reales con APIs externas
- Siempre usa servicios reales (OpenAI, Sora, bases de datos, etc.)
- Si una API requiere autenticación, solicita las credenciales reales
- Si hay costos involucrados, informa al usuario pero implementa la versión real

El propósito es tener código production-ready desde el primer momento.
