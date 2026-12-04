/**
 * Configura a assinatura de release do Android no CI a partir dos Secrets do GitHub.
 * Quando algum secret está ausente, mantém a assinatura padrão de debug e emite aviso no workflow.
 */

import { Buffer } from 'node:buffer';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const keystoreBase64 = process.env.ANDROID_KEYSTORE_BASE64?.trim() ?? '';
const storePassword = process.env.ANDROID_KEYSTORE_PASSWORD ?? '';
const keyAlias = process.env.ANDROID_KEY_ALIAS?.trim() ?? '';
const keyPassword = process.env.ANDROID_KEY_PASSWORD ?? '';

if (!keystoreBase64 || !storePassword || !keyAlias || !keyPassword) {
  console.log('::warning::Secrets ANDROID_KEYSTORE_* ausentes ou incompletos; o APK será assinado com a chave de debug temporária.');
  process.exit(0);
}

const androidDir = path.resolve('android');
const gradlePropertiesPath = path.join(androidDir, 'gradle.properties');
const buildGradlePath = path.join(androidDir, 'app', 'build.gradle');
const keystorePath = path.join(androidDir, 'app', 'release.keystore');

if (!existsSync(gradlePropertiesPath) || !existsSync(buildGradlePath)) {
  throw new Error('Pasta android/ não encontrada. Execute expo prebuild antes de configurar a assinatura.');
}

const keystoreBytes = Buffer.from(keystoreBase64.replace(/\s+/g, ''), 'base64');
if (!keystoreBytes.length) {
  throw new Error('ANDROID_KEYSTORE_BASE64 está vazio após decodificação.');
}
writeFileSync(keystorePath, keystoreBytes);

const escapeProp = value => value.replace(/\\/g, '\\\\').replace(/([#!:=])/g, '\\$1');
const existingProps = readFileSync(gradlePropertiesPath, 'utf8')
  .split(/\r?\n/)
  .filter(line => !line.startsWith('MYAPP_UPLOAD_'));

existingProps.push(
  'MYAPP_UPLOAD_STORE_FILE=release.keystore',
  `MYAPP_UPLOAD_STORE_PASSWORD=${escapeProp(storePassword)}`,
  `MYAPP_UPLOAD_KEY_ALIAS=${escapeProp(keyAlias)}`,
  `MYAPP_UPLOAD_KEY_PASSWORD=${escapeProp(keyPassword)}`,
);
writeFileSync(gradlePropertiesPath, `${existingProps.join('\n').trimEnd()}\n`, 'utf8');

let gradle = readFileSync(buildGradlePath, 'utf8');

if (!gradle.includes('signingConfigs {')) {
  throw new Error('Bloco signingConfigs não encontrado em android/app/build.gradle.');
}

if (!gradle.includes('MYAPP_UPLOAD_STORE_FILE')) {
  gradle = gradle.replace(
    /signingConfigs\s*\{/,
    `signingConfigs {\n        release {\n            if (project.hasProperty('MYAPP_UPLOAD_STORE_FILE')) {\n                storeFile file(MYAPP_UPLOAD_STORE_FILE)\n                storePassword MYAPP_UPLOAD_STORE_PASSWORD\n                keyAlias MYAPP_UPLOAD_KEY_ALIAS\n                keyPassword MYAPP_UPLOAD_KEY_PASSWORD\n            }\n        }`,
  );
}

const releaseBlockPattern = /(release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
if (!releaseBlockPattern.test(gradle)) {
  throw new Error('Configuração signingConfig signingConfigs.debug não encontrada em buildTypes.release.');
}
gradle = gradle.replace(releaseBlockPattern, '$1signingConfig signingConfigs.release');

writeFileSync(buildGradlePath, gradle, 'utf8');
console.log('Assinatura Android de release configurada em android/app/release.keystore.');
