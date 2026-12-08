'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { catalogar } = require('./catalogo.cjs');

const espacio = path.resolve(__dirname, '..');
const cuerpo = 'Instrucción ficticia que debe quedar fuera del catálogo.';

function ficha(nombre, descripcion = 'Descripción ficticia.') {
  return `---\nname: ${nombre}\ndescription: ${descripcion}\n---\n${cuerpo}\n`;
}

function fixture(t) {
  const raiz = fs.mkdtempSync(path.join(__dirname, 'fixture-catalogo-'));
  const limpiar = [() => fs.rmdirSync(raiz)];
  t.after(() => {
    for (const retirar of limpiar.reverse()) retirar();
  });

  function directorio(ruta) {
    fs.mkdirSync(ruta);
    limpiar.push(() => fs.rmdirSync(ruta));
    return ruta;
  }

  function archivo(ruta, contenido) {
    fs.writeFileSync(ruta, contenido, { flag: 'wx' });
    limpiar.push(() => fs.unlinkSync(ruta));
    return ruta;
  }

  const skills = directorio(path.join(directorio(path.join(raiz, '.agents')), 'skills'));

  function skill(carpeta, contenido) {
    archivo(path.join(directorio(path.join(skills, carpeta)), 'SKILL.md'), contenido);
  }

  function enlace(destino, ruta, tipo) {
    try {
      fs.symlinkSync(destino, ruta, tipo);
    } catch (error) {
      if (!['EPERM', 'EACCES', 'ENOTSUP', 'ENOSYS'].includes(error.code)) throw error;
      t.skip(`Enlace ${tipo} no probado: ${error.code}`);
      return false;
    }
    limpiar.push(() => fs.unlinkSync(ruta));
    return true;
  }

  return { raiz, skills, directorio, archivo, skill, enlace };
}

test('descubre las dos Skills del proyecto con descriptores y rutas relativas', () => {
  const catalogo = catalogar();
  for (const nombre of ['consulta-memoria', 'entrega-segura']) {
    const descriptor = catalogo.find(({ name }) => name === nombre);
    assert.ok(descriptor, nombre);
    assert.deepEqual(Object.keys(descriptor), ['name', 'description', 'ruta']);
    assert.ok(descriptor.description.trim());
    assert.equal(descriptor.ruta, `.agents/skills/${nombre}/SKILL.md`);
  }
});

test('descubre nuevas Skills directas, ordena por nombre y omite el cuerpo', (t) => {
  const { raiz, skills, directorio, archivo, skill } = fixture(t);
  skill('a-carpeta', ficha('z-ficticia'));
  skill('z-carpeta', `\uFEFF${ficha('a-nueva', '"Ficticia: nueva."').replaceAll('\n', '\r\n')}`);
  const contenedor = directorio(path.join(skills, 'sin-skill'));
  archivo(path.join(directorio(path.join(contenedor, 'anidada')), 'SKILL.md'), ficha('anidada'));
  archivo(path.join(skills, 'SKILL.md'), ficha('directa-sin-carpeta'));

  const esperado = [
    { name: 'a-nueva', description: 'Ficticia: nueva.', ruta: '.agents/skills/z-carpeta/SKILL.md' },
    { name: 'z-ficticia', description: 'Descripción ficticia.', ruta: '.agents/skills/a-carpeta/SKILL.md' },
  ];
  assert.deepEqual(catalogar(raiz), esperado);
  assert.deepEqual(catalogar(raiz), esperado);
  assert.ok(!JSON.stringify(catalogar(raiz)).includes(cuerpo));
});

test('rechaza frontmatter inválido', async (t) => {
  const casos = {
    'cabecera ausente': `# Cuerpo\n${ficha('ficticia')}`,
    'cabecera sin cierre': '---\nname: ficticia\ndescription: Descripción',
    'descripción ausente': '---\nname: ficticia\n---\n',
    'nombre vacío': ficha('""'),
    'clave repetida': ficha('ficticia\nname: repetida'),
    'clave desconocida': ficha('ficticia\notro: extra'),
    'valor estructurado': ficha('ficticia', '[uno, dos]'),
    'valor multilínea': ficha('ficticia', '|\n  descripción'),
  };
  for (const [nombre, contenido] of Object.entries(casos)) {
    await t.test(nombre, (subprueba) => {
      const { raiz, skill } = fixture(subprueba);
      skill('invalida', contenido);
      assert.throws(() => catalogar(raiz), /Metadatos inválidos en \.agents\/skills\/invalida\/SKILL\.md/);
    });
  }
});

test('rechaza nombres de Skill duplicados entre carpetas', (t) => {
  const { raiz, skill } = fixture(t);
  skill('primera', ficha('duplicada'));
  skill('segunda', ficha("'duplicada'"));
  assert.throws(() => catalogar(raiz), /Skill duplicada: "duplicada"/);
});

test('excluye un enlace de directorio hacia fuera de la raíz de Skills', (t) => {
  const { raiz, skills, directorio, archivo, skill, enlace } = fixture(t);
  skill('local', ficha('local'));
  const exterior = directorio(path.join(raiz, 'externa'));
  archivo(path.join(exterior, 'SKILL.md'), ficha('externa'));
  const tipo = process.platform === 'win32' ? 'junction' : 'dir';
  if (!enlace(exterior, path.join(skills, 'enlace'), tipo)) return;
  assert.deepEqual(catalogar(raiz).map(({ name }) => name), ['local']);
});

test('excluye un SKILL.md enlazado hacia fuera de la raíz de Skills', (t) => {
  const { raiz, skills, directorio, archivo, enlace } = fixture(t);
  const exterior = archivo(path.join(raiz, 'externa.md'), ficha('externa'));
  const carpeta = directorio(path.join(skills, 'enlazada'));
  if (!enlace(exterior, path.join(carpeta, 'SKILL.md'), 'file')) return;
  assert.deepEqual(catalogar(raiz), []);
});

test('rechaza una raíz fuera del espacio autorizado', () => {
  assert.throws(() => catalogar(path.resolve(espacio, '..')), /Raíz fuera del espacio autorizado/);
});
