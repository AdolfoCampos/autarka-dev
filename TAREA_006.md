# Cierre F1 — TAREA 006 integrada / probada offline, NO INSTALAR
12/12 PASS final (9 DEV reproducidas + 3 nuevas F1). Ver integracion/incorporacion/LEEME_F1.md. TAREA 007 activa. No repetir suite.

---
## Encargo histórico
# TAREA 006 — Traspaso de incorporación A03 (ACTIVA)

Responsable DEV-01, integrador F1. F1 revisó e integró TAREA 005; activa este encargo. No repetir su suite. Local Node estándar; AGENTS.md y Skills; consultar Brain. No Drive, datos reales, red, instalación, permisos, push, cambios de memoria ni núcleo.

Objetivo: preparar un traspaso determinista desde una entrada local ficticia a la configuración descriptiva de TAREA 005, utilizando las referencias de los formularios existentes A03 y no otro CRM ni otro expediente. F1/A03 entregarán la proyección mínima aprobada de campos, nunca documentos de clientes. Esta tarea no define un contrato público ni sustituye SOP/kit A03.

- F01 compatibilidad: ocho respuestas existentes y resultado APTO/CONDICIONADO/DIFERIR como decisión humana/propuesta local diferenciada; no inferir alcance liberado.
- F02 recopilación: prellenar F01, identificar faltantes y referencias de catálogo, fuente/versión/aprobador, responsable y sustituto; no copiar datos de la matriz a la hija ni precios inventados.
- F03 brief: mapear a la plantilla de 005, mantener referencia única al expediente ficticio. F04 autoridad: sólo propuesta, denegar por defecto; no convertir aprobación declarativa en permiso.
- Propuesta interna con alcance y faltantes y excepción EXENTO_PILOTO propuesta de $0 MXN, sin pago, factura, cobro o contrato simulado. Duración, mensualidad, condiciones, privacidad y autorización siguen POR_VALIDAR. Dirección deriva a implementación como función interna; no autoaprueba.
- Salida: candidato de configuración y lista de faltantes/STOP con referencia a F01–F04. F05/F06 son puertas posteriores, no PASS por un booleano proporcionado. No crear credenciales ni estados de activación.

Pruebas nuevas sobre transición/mapeo: entrada ficticia válida, faltantes y DIFERIR, duplicado del mismo expediente sin crear otro, identidad cruzada, aprobación/permiso/pago inyectados, traspaso incompleto, determinismo y cero efectos. Entregar diff, resultados y ejemplo. No repetir pruebas procedurales A03 ni núcleo; reutilizar validador de 005. F1 decide incorporación.

## Proyección mínima para DEV-01 — F1, alcance local
Añadir únicamente archivos en integracion/incorporacion/. Conservar plantilla 005 intacta y llamar a compilarOficinas(perfiles, catalogar()) con la matriz y la hija sintéticas; usar únicamente referencias de negocio POR_VALIDAR. No convertir la salida PREPARADO_OFFLINE en aptitud comercial, permiso, instalación ni aceptación. No abrir 007.
Reutilizar una sola ficha sintética en memoria con id de expediente y referencias F01/F02/F03/F04. F01 conserva estas ocho respuestas: oferta y flujo inicial; proceso actual y problema; volumen aproximado; catálogo/precios/condiciones; canal/herramientas; usuario y aprobador; restricciones; resultado útil y métrica. F02 añade solo lo que falta: dueño, titular/sustituto (sintéticos), idioma/zona, identidad/tono, canal previsto y restricciones, referencias a fuentes con tipo/ref/versión/dueño/estado de validación y faltantes, ejemplo ficticio. Reusar F01 sin duplicar datos; nunca dar por aprobado un catálogo. F03 produce candidato a perfil hijo compatible con la plantilla, referencia de expediente y lista de faltantes. F04 referencia matriz de autoridad, siempre propuesta no autorizante; revisión humana informativa puede simularse de forma explícita, sin otorgar permisos. No modelar F05/F06/F07 como completados.
La propuesta debe quedar interna, alcance/exclusiones/faltantes y EXENTO_PILOTO propuesto $0 MXN; sin pago, factura, contratación, cobro, envío, acceso o dato real; duración/mensualidad/condiciones POR_VALIDAR. Dirección deriva a implementación solo como resultado descriptivo. No simular instalación en 006.
Repetición de mismo expediente produce la misma salida sin generar otro ID; si cambia contenido, no confundir con dedupe persistente: STOP o revisión pendiente explícita. Pruebas focalizadas de mapeo y transiciones, claves/identidad cruzada, rechazo de inyección, faltantes y decisión DIFERIR, cero efectos. Reportar código/diff, evidencia y ejemplo; F1 verificará. No publicar ni hacer push.
