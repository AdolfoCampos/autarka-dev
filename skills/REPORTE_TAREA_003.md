# Entrega local de TAREA 003

El catálogo descubre Skills locales y devuelve nombre, descripción y ruta relativa, en orden por nombre. Acepta frontmatter de dos campos con valores de texto en una línea. La nueva Skill documenta la búsqueda selectiva y la trazabilidad de sus resultados.

Antes de implementar ejecuté `node brain/consultar.cjs 'Skills catálogo descubrimiento metadatos frontmatter memoria Brain consulta selectiva estados fuentes aprendizaje'`. BRA-001 (`PROPUESTA`) orientó el registro de aprendizajes para revisión. BRA-002 (`VERIFICADO`, salida del propietario en PowerShell) aportó el antecedente de búsqueda local. BKH-002 (`PROPUESTA`) contextualizó la carga selectiva de instrucciones.

En Node v24.14.1, `node skills/catalogo.cjs` mostró las dos Skills. `node skills/pruebas_catalogo.cjs` registró 13 PASS, 0 FAIL y 2 omitidas por `EPERM` al crear enlaces. El rechazo de una raíz externa pasó.

Propongo documentar esa limitación de Windows como evidencia de esta corrida local, sujeta a validación de CENTRAL. F1 puede revisar el diff, verificar los enlaces en un entorno permitido y decidir si incorpora el delta.
