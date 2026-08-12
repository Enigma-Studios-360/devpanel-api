/**
 * Smoke tests (F0.5). Pure, deterministic, no DB/network — guard the
 * security-critical logic so the repo "aguanta ojos ajenos" and future
 * changes don't silently regress it. Run with `npm test`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';

import { classify } from '../src/modules/imports/import.service';
import { PRESET_BY_STACK_ID, type VercelFrameworkPreset } from '../src/modules/deploy/deploy.service';
import { ClassroomModel, classroomToJson } from '../src/modules/classroom/classroom.model';
import {
  updateAssignmentSchema,
  submitAssignmentSchema,
} from '../src/modules/classroom/classroom.validation';
import { encryptSecret, decryptSecret } from '../src/shared/utils/crypto';

// --- imports.classify: el filtro de seguridad del "Sube tu proyecto" --------

test('classify: detecta SECRETOS por nombre de archivo', () => {
  assert.equal(classify('proyecto/.env', 100), 'SECRETO');
  assert.equal(classify('a/b/.env.local', 100), 'SECRETO');
  assert.equal(classify('config/credentials.json', 100), 'SECRETO');
  assert.equal(classify('keys/id_rsa', 100), 'SECRETO');
  assert.equal(classify('certs/server.pem', 100), 'SECRETO');
  assert.equal(classify('gcp/serviceaccount-prod.json', 100), 'SECRETO');
});

test('classify: excluye ruido (deps, vcs, basura, logs, editor)', () => {
  assert.equal(classify('node_modules/lodash/index.js', 100), 'DEPENDENCIAS');
  assert.equal(classify('.git/config', 100), 'CONTROL_DE_VERSIONES');
  assert.equal(classify('.DS_Store', 100), 'BASURA_SISTEMA');
  assert.equal(classify('logs/app.log', 100), 'LOGS_Y_CACHE');
  assert.equal(classify('.idea/workspace.xml', 100), 'CONFIG_EDITOR');
});

test('classify: conserva código normal y corta archivos enormes', () => {
  assert.equal(classify('src/index.ts', 100), null);
  assert.equal(classify('README.md', 100), null);
  assert.equal(classify('assets/logo.png', 100), null);
  assert.equal(classify('huge.bin', 96 * 1024 * 1024), 'DEMASIADO_GRANDE');
});

// --- classroom: la redacción del inviteCode (bug de fuga arreglado) ----------

test('classroomToJson: el inviteCode SOLO llega al PROFESOR', () => {
  const doc = new ClassroomModel({
    name: 'AWP 10B',
    inviteCode: 'ABCD2345',
    createdBy: new Types.ObjectId(),
  });

  const profe = classroomToJson(doc, 'PROFESOR');
  assert.equal(profe['inviteCode'], 'ABCD2345', 'el profesor SÍ ve el código');

  const alumno = classroomToJson(doc, 'ALUMNO');
  assert.equal(alumno['inviteCode'], undefined, 'el alumno NO recibe el código');

  // higiene de serialización
  assert.equal(typeof profe['_id'], 'string');
  assert.equal(profe['__v'], undefined);
});

test('classroomToJson: por defecto (toJSON) nunca incluye el código', () => {
  const doc = new ClassroomModel({
    name: 'x',
    inviteCode: 'ZZZZ9999',
    createdBy: new Types.ObjectId(),
  });
  const raw = doc.toJSON() as Record<string, unknown>;
  assert.equal(raw['inviteCode'], undefined, 'el toJSON crudo redacta el código');
});

// --- classroom: validación de entregas / fechas -----------------------------

test('updateAssignmentSchema: rechaza dueAt vacío, acepta fecha o null', () => {
  assert.equal(updateAssignmentSchema.safeParse({ dueAt: '' }).success, false);
  assert.equal(updateAssignmentSchema.safeParse({ dueAt: 'no-es-fecha' }).success, false);
  assert.equal(updateAssignmentSchema.safeParse({ dueAt: '2026-09-01T10:00:00Z' }).success, true);
  assert.equal(updateAssignmentSchema.safeParse({ dueAt: null }).success, true);
});

test('submitAssignmentSchema: exige owner/repo y es estricto', () => {
  assert.equal(submitAssignmentSchema.safeParse({ repoFullName: 'ana-dev/practica-1' }).success, true);
  assert.equal(submitAssignmentSchema.safeParse({ repoFullName: 'sinbarra' }).success, false);
  // .strict(): no acepta campos extra (p.ej. un submittedAt del cliente)
  assert.equal(
    submitAssignmentSchema.safeParse({ repoFullName: 'a/b', submittedAt: '2020-01-01' }).success,
    false,
  );
});

// --- deploy: los presets que mandamos a Vercel deben ser válidos ------------

test('PRESET_BY_STACK_ID: todos los framework son presets válidos de Vercel', () => {
  const allowed = new Set<VercelFrameworkPreset>([
    'nextjs', 'angular', 'vite', 'create-react-app', 'nuxtjs', 'astro',
    'sveltekit', 'remix', 'gatsby', 'vue', 'svelte', 'hugo', 'jekyll',
    'eleventy', 'docusaurus', 'other',
  ]);
  for (const [id, preset] of Object.entries(PRESET_BY_STACK_ID)) {
    assert.ok(allowed.has(preset.framework), `preset '${id}' usa framework inválido: ${preset.framework}`);
    assert.ok(preset.buildCommand.length > 0, `preset '${id}' sin buildCommand`);
  }
  assert.equal(PRESET_BY_STACK_ID['angular']?.framework, 'angular');
  assert.equal(PRESET_BY_STACK_ID['nextjs']?.framework, 'nextjs');
});

// --- crypto: cifrado del token OAuth de GitHub (round-trip) ------------------

test('crypto: encrypt/decrypt hace round-trip y no guarda el valor en claro', () => {
  const secret = 'ghp_ejemplo_de_token_1234567890';
  const enc = encryptSecret(secret);
  assert.notEqual(enc, secret, 'el ciphertext no debe ser el texto plano');
  assert.equal(decryptSecret(enc), secret, 'debe descifrar al valor original');
});
