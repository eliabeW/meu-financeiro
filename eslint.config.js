/**
 * Configuração de análise estática: aplica as regras do Expo ao código do projeto.
 */

const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([expo, { ignores: ['dist/**', '.expo/**', 'android/**', 'android-bundle-check/**'] }]);
