# TAREA 003 — Descubrimiento de Skills y uso de memoria

**Responsable:** DEV-01. **Integrador:** F1. **Alcance:** candidato local, sin datos reales, red, instalación de paquetes, push ni despliegue.

## Objetivo
Consultar el cerebro por iniciativa propia antes de implementar; construir un catálogo ligero que muestre nombre y descripción de Skills locales sin cargar sus instrucciones completas en el contexto del modelo. No es un selector automático de herramientas ni un permiso de ejecución.

## Entrega
1. Aplica AGENTS.md y la Skill entrega-segura. Decide las palabras de búsqueda según esta misión y consulta Brain. Indica IDs, estados y aplicación en el reporte. No modifiques memoria.
2. Implementa `skills/catalogo.cjs` con Node estándar. Descubre carpetas directas bajo `.agents/skills` con `SKILL.md`; reconoce únicamente frontmatter simple `name` y `description`, sin dependencias. Devuelve JSON ordenado de descriptores y rutas relativas. No devuelvas cuerpo de instrucciones, no ejecutes scripts, no sigas symlinks ni rutas fuera de la raíz; rechaza duplicados y metadatos inválidos. Sin cambios a la Skill entrega-segura.
3. Agrega una Skill propia `.agents/skills/consulta-memoria/SKILL.md` para enseñar búsqueda selectiva, estados, fuentes y propuestas de aprendizaje; sin permisos nuevos. El catálogo debe encontrar ambas Skills sin nombres codificados en el descubrimiento.
4. Crea `skills/pruebas_catalogo.cjs` con pruebas focalizadas: dos Skills existentes, orden estable, ausencia de cuerpo, descubrimiento de nueva Skill ficticia en fixture local aislado, metadatos inválidos y duplicados rechazados, exclusión de enlace/ruta externa (si Windows impide crear enlace, reportar caso no probado, nunca PASS inventado). No borrar archivos existentes; no ampliar permisos.
5. Ejecuta pruebas de catálogo y una consulta Brain relevante. Conserva evidencia y entrega resumen breve, lista de archivos y diff si Git lo permite en lectura. No uses git add, commit, push, ni escribas .git. No repitas pruebas cerradas de otros módulos. Si falta permiso, STOP y reporta.

## Criterios de aceptación
Catálogo descubre ambas Skills; devuelve solo metadatos; pruebas positivas y negativas verificadas; reporte demuestra consulta real de Brain antes del trabajo y propuesta de aprendizaje si corresponde. F1 conserva autoridad de integración. El propietario no necesita ejecutar operaciones de Git para esta tarea local.
