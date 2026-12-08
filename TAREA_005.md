# Cierre F1 — TAREA 005 integrada / probada offline, NO INSTALAR
14/14 PASS final (10 DEV reproducidas + 4 nuevas F1). Ver integracion/plantilla/LEEME_F1.md. No repetir. TAREA 006 activa. 

---
## Encargo histórico
# TAREA 005 — Plantilla configurable de matriz y oficina hija (ACTIVA)

Responsable DEV-01; integrador F1. Mandato DEC-AUTARKA-MATRIZ-PILOTO-20261207. Node estándar, local, sin red, datos reales, instalación, push o cambios a memoria, AGENTS, main o núcleo. Consultar Brain por iniciativa propia y seleccionar Skills pertinentes. Si hay cambios locales de TAREA 004, preservarlos y reportarlos; no mezclarlos.

## Objetivo funcional
Crear un único validador/compilador descriptivo para dos configuraciones ficticias: MATRIZ_DEMO (Autarka) y HIJA_DEMO_001 (referencia de incorporación MiAnuario, sin identidad comercial ni precios reales). Misma plantilla, núcleo y roles Recepción, Dirección, Comercial; implementación es función interna de matriz, no cuarto departamento vendido. No crear CRM, cotizador, dispatcher, observador ni otro motor. Reutilizar catalogar() de skills/catalogo.cjs y el patrón integracion/perfil_demo.json, sin modificar ninguno ni tratar las Skills DEV como competencias comerciales. Mafer r03 es una referencia custodiada por C00/F1, no copiar, reescribir ni ejecutar.

## Entrega
- Archivos nuevos bajo integracion/plantilla/: una plantilla versionada, dos fixtures independientes, módulo puro que valide y produzca un manifiesto descriptivo nuevo, suite focalizada y reporte/diff. Un único camino para ambas oficinas.
- Reflejar las seis capas de F03 A03 como referencias/descriptores: identidad, competencias transversales, puestos/especialidad, conocimiento, infraestructura, gobernanza. Usar IDs sintéticos separados, idioma/zona horaria, roles y referencias de catálogo/Skill sin datos de clientes ni secretos. Referencias no verificadas marcadas POR_VALIDAR. Separar catálogo DEV (selección existente por metadatos) de competencias de negocio (referencias declaradas, no autoridad).
- Validar esquema local estricto: claves exactas, tipos/longitudes/enum acotados, duplicados, identificadores cruzados, ausencia de paths arbitrarios, campos ejecutables y claves de autoridad inyectadas. Sólo MOCK_LOCAL y OFFLINE_MOCK; ninguna configuración habilita operaciones ni modifica permisos; real/CRM/WhatsApp/API/escritura/contacto/gasto/instalación siempre bloqueados. No permitir overrides de estas reglas desde JSON.
- Validar ambos perfiles juntos para detectar duplicación de instancia, dueño sintético o referencia de datos de cliente. Los objetos derivados no comparten estado mutable ni heredan datos/propiedades de otra instancia. No afirmar aislamiento real por esta prueba.
- Producir manifiesto determinista (mismos datos = misma salida), versión, referencias faltantes y estado PREPARADO_OFFLINE o PENDIENTE, nunca LIBERADO, INSTALADO o OPERATIVO. No generar credenciales, enlaces de acceso, tarifas, cotizaciones, autorizaciones, almacenamiento persistente ni invocaciones de proveedor/núcleo.
- Pruebas nuevas: dos perfiles válidos con selección distinta de Skills DEV existentes; ausencia/duplicación Skill; referencia de negocio pendiente; claves o permisos inyectados; modo real; rol/ID incorrectos; colisión cruzada; aislamiento de objetos; determinismo; no efectos/red. Conservar evidencia y reportar límites. No repetir 001/003, 004, R3/R4-A ni r0.51. F1 revisa antes de incorporar.

## Aceptación
Una configuración nueva y saneada se valida mediante la misma función, sin editar núcleo; los faltantes no se inventan y ningún dato declarativo concede permiso. La entrega es local y no prueba instalación, autenticación, segregación real ni piloto. No abrir 006 sin mandato F1.

---

## Encargo anterior (histórico, sustituido por este mandato)

# TAREA 005 — Plantilla configurable de oficina (EN COLA, NO EJECUTAR AÚN)

Responsable DEV-01, integración F1. Sin dependencia de NVIDIA o CRM nuevo. Aplicar AGENTS.md y Skills; consulta previa Brain. No modificar memoria ni main, no instalar, no red, no datos reales.

Preparar plantilla de configuración local de oficina ficticia y un validador determinista Node estándar. Reutilizar el perfil local de integración y el catálogo de Skills; separar roles, descriptores de Skills, selección de perfil empresarial y proveedor (siempre MOCK_LOCAL deshabilitado real). Nada en JSON debe habilitar operaciones, cambiar permisos del núcleo ni elegir herramientas arbitrarias. Dos fixtures ficticios con distinta selección de Skills, no dos motores ni dos CRM. No cambiar contrato comercial ni convertir configuración en autorización. F1 conserva las políticas vinculantes; C00 conserva Mafer.

Entregar código candidato en `integracion/plantilla/`, ejemplos saneados, y pruebas nuevas: configuración válida de dos perfiles descriptivos, Skill ausente/duplicada, clave inesperada, modo real o permiso inyectado, aislamiento entre perfiles, sin llamadas al núcleo/proveedor. No afirmar portabilidad comercial completa. La incorporación y activación siguen bajo F1. No abrir esta misión hasta recibir mandato F1 posterior a TAREA 004.
